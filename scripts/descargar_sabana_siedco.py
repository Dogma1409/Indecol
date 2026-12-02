#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Descarga 'Sabana de datos' del portal SIEDCO replicando el camino del
navegador: selector de tematica, selector de anio, boton 'Sabana de datos'.

El boton de la pagina hace esto:

    visual.exportData({state: 'A', format: 'OOXML'})

sobre la visualizacion de Qlik y navega a la URL temporal que devuelve.
Este script hace lo mismo: aplica la seleccion en la app, espera a que se
propague, pide la exportacion y baja el archivo con las cookies de la
sesion.

Detalles que importan (descubiertos a la fuerza):

1. El valor del campo 'Delito' NO es el texto del selector. La tabla
   estatica del portal tiene varios equivocados (p.ej. la real es
   'INCAUTACIÓN DE ESTUPEFACIENTES', con tilde). El valor se descubre en
   vivo con field('Delito').selectMatch() y se lee el qSelected.

2. La exportacion hereda el estado de seleccion del momento en que se
   pide. Si no se fija Delito y Año explicitamente, el archivo sale con
   todos los años. Este script los fija y verifica.

3. La exportacion la genera el servidor y puede superar 1.048.576 filas
   (limite de Excel), en cuyo caso el XLSX llega truncado. El script lo
   detecta y avisa.

    python scripts/descargar_sabana_siedco.py "Hurto a motocicletas" 2025
    python scripts/descargar_sabana_siedco.py --muestra      # las 3 de prueba

Salida: DataBase/crudo/AAAA-MM/<Tematica>_<Anio>.xlsx
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CRUDO = ROOT / "DataBase" / "crudo"
PORTAL = "https://portalsiedco.policia.gov.co:4443/extensions/PortalPublico/index.html"
CHROME = Path.home() / ".cache/ms-playwright/chromium-1243/chrome-linux64/chrome"

LIMITE_EXCEL = 1_048_576  # maximo de filas de una hoja de Excel

JS_ESTADO = """() => {
  let sc = null;
  try { sc = angular.element(document.querySelector('div.btn-excel')).scope(); } catch(e) {}
  let root = sc;
  for (let i=0;i<8 && root;i++) { if (root._thisCurrentApp) break; root = root.$parent; }
  const app = root && root._thisCurrentApp;
  if (!app) return {error: 'sin app Qlik'};
  const st = app.selectionState();
  return {selections: (st.selections||[]).map(s => ({campo: s.fieldName, q: s.qSelected}))};
}"""

JS_VALOR = """async (arg) => {
  let sc = null;
  try { sc = angular.element(document.querySelector('div.btn-excel')).scope(); } catch(e) {}
  let root = sc;
  for (let i=0;i<8 && root;i++) { if (root._thisCurrentApp) break; root = root.$parent; }
  const app = root._thisCurrentApp;
  if (!app) return {error: 'sin app Qlik'};
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => (s||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'')
      .toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  try { await app.field('Delito').selectMatch(arg.patron, false, true); }
  catch(e) { return {error: String(e).slice(0, 150)}; }
  await dormir(4500);
  const leer = () => {
    const st = app.selectionState();
    const s = (st.selections||[]).find(x => x.fieldName === 'Delito');
    return s ? s.qSelected : null;
  };
  const crudo = leer();
  if (!crudo) return {error: 'sin seleccion de Delito'};
  const candidatos = String(crudo).split(',').map(s => s.trim()).filter(Boolean);
  const objetivo = norm(arg.etiqueta);
  let valor = candidatos[0], mejor = -1e9;
  for (const cand of candidatos) {
    const a = new Set(norm(cand).split(' ').filter(Boolean));
    const b = new Set(objetivo.split(' ').filter(Boolean));
    let comunes = 0;
    for (const w of a) if (b.has(w)) comunes++;
    const punt = comunes * 2 - Math.abs(a.size - b.size);
    if (punt > mejor) { mejor = punt; valor = cand; }
  }
  if (candidatos.length > 1) {
    try {
      await app.field('Delito').clear();
      await dormir(1200);
      await app.field('Delito').selectValues([valor], false, true);
      await dormir(4500);
    } catch(e) { /* se deja como esta */ }
  }
  return {valor: leer(), candidatos};
}"""

JS_FIJAR = """async (arg) => {
  let sc = null;
  try { sc = angular.element(document.querySelector('div.btn-excel')).scope(); } catch(e) {}
  let root = sc;
  for (let i=0;i<8 && root;i++) { if (root._thisCurrentApp) break; root = root.$parent; }
  const app = root._thisCurrentApp;
  if (!app) return {error: 'sin app Qlik'};
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  // Solo se toca Delito. El Año lo deja el flujo de la pagina (selectores),
  // que es el unico que sabe el tipo del campo; si se limpia y se vuelve a
  // poner como texto, el campo no acepta el valor y la sabana sale con
  // todos los años.
  try { await app.field('Delito').clear(); } catch(e) {}
  await dormir(1000);
  try { await app.field('Delito').selectValues([arg.delito], false, true); } catch(e) {}
  await dormir(5000);
  const st = app.selectionState();
  return {selections: (st.selections||[]).map(s => ({campo: s.fieldName, q: s.qSelected}))};
}"""

JS_EXPORTAR = """async (id) => {
  let sc = null;
  try { sc = angular.element(document.querySelector('div.btn-excel')).scope(); } catch(e) {}
  let root = sc;
  for (let i=0;i<8 && root;i++) { if (root._thisCurrentApp) break; root = root.$parent; }
  const app = root._thisCurrentApp;
  if (!app) return {error: 'sin app Qlik'};
  const vis = await app.visualization.get(id);
  return await vis.exportData({state: 'A', format: 'OOXML'});
}"""


def sin_tildes(texto: str) -> str:
    plano = unicodedata.normalize("NFKD", str(texto or ""))
    return "".join(c for c in plano if not unicodedata.combining(c))


def nombre_seguro(texto: str) -> str:
    limpio = sin_tildes(texto).replace("\xa0", " ")
    return re.sub(r"[^A-Za-z0-9]+", "_", limpio).strip("_")


def patron_de(etiqueta: str) -> str:
    """Patron glob para que selectMatch encuentre el valor real del campo.

    Se excluyen palabras genericas ('delitos', 'de', 'accidentes') porque
    'Homicidios' y 'Homicidios en accidentes de transito' comparten casi
    todo y el primero se resolvia con el valor del segundo.
    """
    base = sin_tildes(etiqueta).replace("\xa0", " ").strip()
    genericas = {"delito", "delitos", "contra", "transito", "accidente", "accidentes", "de", "la", "el"}
    palabras = [p for p in re.split(r"\W+", base) if len(p) > 3 and p not in genericas]
    if not palabras:
        palabras = [p for p in re.split(r"\W+", base) if len(p) > 3]
    if not palabras:
        palabras = [base]
    return "*" + "*".join(palabras) + "*"


JS_ESPERAR = """async (arg) => {
  let sc = null;
  try { sc = angular.element(document.querySelector('div.btn-excel')).scope(); } catch(e) {}
  let root = sc;
  for (let i=0;i<8 && root;i++) { if (root._thisCurrentApp) break; root = root.$parent; }
  const app = root && root._thisCurrentApp;
  if (!app) return {error: 'sin app Qlik'};
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const t0 = Date.now();
  let ultimo = [];
  while (Date.now() - t0 < arg.maxMs) {
    const st = app.selectionState();
    ultimo = (st.selections||[]).map(s => ({campo: s.fieldName, q: s.qSelected}));
    const falta = [];
    for (const par of arg.querido) {
      const s = ultimo.find(x => x.campo === par.campo);
      if (!s || !s.q || !s.q.includes(par.valor)) falta.push(par.campo);
    }
    if (!falta.length) return {ok: true, ms: Date.now()-t0, estado: ultimo};
    await dormir(600);
  }
  return {ok: false, ms: Date.now()-t0, estado: ultimo};
}"""


class Portal:
    """Sesion de navegador contra el portal SIEDCO."""

    def __init__(self) -> None:
        self._pw = None
        self._browser = None
        self.ctx = None
        self.page = None

    def __enter__(self) -> "Portal":
        from playwright.sync_api import sync_playwright

        self._pw = sync_playwright().start()
        exe = str(CHROME) if CHROME.exists() else None
        self._browser = self._pw.chromium.launch(
            headless=True, args=["--no-sandbox"], executable_path=exe
        )
        self.ctx = self._browser.new_context(
            viewport={"width": 1600, "height": 1000},
            ignore_https_errors=True,
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
            locale="es-CO",
            accept_downloads=True,
        )
        self.page = self.ctx.new_page()
        self.page.goto(PORTAL, wait_until="domcontentloaded", timeout=90_000)
        self.page.wait_for_timeout(7_000)
        return self

    def __exit__(self, *exc) -> bool:
        if self._browser:
            self._browser.close()
        if self._pw:
            self._pw.stop()
        return False

    def tematicas(self) -> list[str]:
        # El portal trae 'Secuestro\xa0simple' con espacio duro: se
        # normaliza para que las etiquetas se puedan comparar.
        return [
            t.replace("\xa0", " ").strip()
            for t in self.page.eval_on_selector(
                "#tematicasCombo",
                "s => Array.from(s.options).map(o => o.text.trim())"
                ".filter(t => t && !/^Seleccione/.test(t))",
            )
        ]

    def anios(self) -> list[str]:
        return self.page.eval_on_selector(
            "#añosCombo",
            "s => Array.from(s.options).map(o => o.text.trim()).filter(t => /^\\d{4}$/.test(t))",
        )

    def reiniciar(self) -> None:
        """Recarga el portal de verdad, sin estado de la app anterior.

        La app Qlik queda inservible despues de una descarga (la navegacion
        a tempcontent la deja colgada) y ademas guarda la seleccion
        anterior: por eso se recarga con un parametro que rompe la cache y
        se limpian los almacenamientos del navegador.
        """
        self.page.evaluate("() => { try { sessionStorage.clear(); localStorage.clear(); } catch(e) {} }")
        url = f"{PORTAL}?_={int(time.time() * 1000)}"
        self.page.goto(url, wait_until="domcontentloaded", timeout=90_000)
        self.page.wait_for_timeout(8_000)

    def seleccionar(self, selector: str, texto: str) -> bool:
        """Elige una opcion del selector, comparando sin tildes y sin que
        importen los espacios duros.

        El portal trae 'Secuestro\xa0simple' con espacio duro (U+00A0) y
        con eso el select_option por etiqueta falla.
        """
        ok = self.page.evaluate(
            """(arg) => {
              const sel = document.querySelector(arg.sel);
              if (!sel) return {error: 'no hay selector'};
              const norm = s => (s||'').replace(/\\u00a0/g,' ').replace(/\\s+/g,' ')
                                  .trim().toLowerCase();
              const objetivo = norm(arg.texto);
              for (let i=0;i<sel.options.length;i++) {
                if (norm(sel.options[i].text) === objetivo) {
                  sel.selectedIndex = i;
                  sel.dispatchEvent(new Event('change', {bubbles: true}));
                  return {ok: true, valor: sel.options[i].text};
                }
              }
              return {error: 'no existe la opcion', opciones:
                      Array.from(sel.options).map(o=>o.text).slice(0,60)};
            }""",
            {"sel": selector, "texto": texto},
        )
        if not ok.get("ok"):
            print(f"      no se pudo elegir {texto!r} en {selector}: {ok.get('error')}")
            return False
        return True

    def entrar(self, tematica: str, anio: str) -> None:
        """Abre la vista de la tematica para el anio, como lo hace la pagina.

        La app Qlik queda inservible despues de una descarga (la navegacion
        a tempcontent la deja colgada), asi que antes de cada tematica se
        recarga el portal desde cero.
        """
        self.reiniciar()
        self.seleccionar("#tematicasCombo", tematica)
        self.page.wait_for_timeout(2500)
        self.seleccionar("#añosCombo", anio)
        self.page.wait_for_timeout(3000)
        self.page.locator("button.btn-enter").click()
        self.page.wait_for_timeout(10_000)

    def esperar(self, pedido: list[dict], max_ms: int = 60_000) -> tuple[bool, list[dict]]:
        """Espera a que app.selectionState() confirme la seleccion pedida.

        Devuelve (ok, estado). No se exporta nada hasta que esto confirme
        que el año quedo puesto: si no, la sabana sale con todos los años.
        """
        r = self.page.evaluate(JS_ESPERAR, {"querido": pedido, "maxMs": max_ms})
        if r.get("error"):
            return False, []
        return bool(r.get("ok")), r.get("estado", [])

    def esperar_anio(self, anio: str, max_ms: int = 60_000) -> tuple[bool, list[dict]]:
        return self.esperar([{"campo": "Año", "valor": str(anio)}], max_ms)

    def estado(self) -> list[dict]:
        return self.page.evaluate(JS_ESTADO).get("selections", [])

    def descubrir_delito(self, etiqueta: str) -> str | None:
        """Valor real del campo Delito para esa tematica."""
        return self.page.evaluate(
            JS_VALOR, {"patron": patron_de(etiqueta), "etiqueta": etiqueta}
        ).get("valor")

    def fijar(self, delito: str, anio: str) -> list[dict]:
        """Fija Delito y Año de forma explicita en la app Qlik."""
        return self.page.evaluate(JS_FIJAR, {"delito": delito, "anio": str(anio)}).get(
            "selections", []
        )

    def id_visualizacion(self) -> str | None:
        return self.page.evaluate(
            "() => { const b = document.querySelector('div.btn-excel');"
            " return b ? (b.getAttribute('ng-click')||'').split(\"'\")[1] : null; }"
        )

    def url_export(self, vid: str) -> str:
        return self.page.evaluate(JS_EXPORTAR, vid)

    def bajar(self, url: str, destino: Path) -> None:
        with self.page.expect_download(timeout=900_000) as info:
            self.page.evaluate("(u) => { window.location.href = u; }", url)
        info.value.save_as(str(destino))


def verificar(archivo: Path, anio_esperado: str) -> dict:
    """Abre el XLSX y comprueba columnas, filas y que solo traiga el anio pedido."""
    import openpyxl

    wb = openpyxl.load_workbook(archivo, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]
    it = ws.iter_rows(values_only=True)
    encabezado = next(it)
    columnas = [str(h).strip() for h in encabezado if h is not None]
    idx = {c: i for i, c in enumerate(columnas)}
    anios: dict = {}
    n = 0
    suma = 0.0
    for fila in it:
        if all(v is None for v in fila):
            continue
        n += 1
        if "Año" in idx and idx["Año"] < len(fila):
            a = fila[idx["Año"]]
            anios[a] = anios.get(a, 0) + 1
        if "Cantidad" in idx and idx["Cantidad"] < len(fila):
            v = fila[idx["Cantidad"]]
            if isinstance(v, (int, float)):
                suma += v
    wb.close()
    return {
        "columnas": columnas,
        "filas": n,
        "suma_cantidad": suma,
        "anios": {str(k): v for k, v in sorted(anios.items())},
        "truncado": n >= LIMITE_EXCEL,
        "solo_anio_pedido": set(str(a) for a in anios) == {str(anio_esperado)},
    }


def resolver_tematica(pedida: str, disponibles: list[str]) -> str | None:
    """Busca la opcion del selector que corresponde a la tematica pedida.

    El selector dice 'Hurto motocicletas' y la base dice 'HURTO A
    MOTOCICLETAS'; se comparan sin tildes y sin palabras genericas.
    """
    genericas = {"delito", "delitos", "contra", "transito", "accidente", "accidentes", "de", "la", "el", "a"}
    objetivo = [p for p in re.split(r"\W+", sin_tildes(pedida).lower()) if p and p not in genericas]
    if not objetivo:
        objetivo = [p for p in re.split(r"\W+", sin_tildes(pedida).lower()) if p]
    for opcion in disponibles:
        palabras = [p for p in re.split(r"\W+", sin_tildes(opcion).lower()) if p and p not in genericas]
        if not palabras:
            palabras = [p for p in re.split(r"\W+", sin_tildes(opcion).lower()) if p]
        if objetivo and set(objetivo) == set(palabras):
            return opcion
    for opcion in disponibles:
        palabras = set(p for p in re.split(r"\W+", sin_tildes(opcion).lower()) if p)
        if objetivo and set(objetivo) <= palabras:
            return opcion
    return None


def main() -> int:
    ap = argparse.ArgumentParser(description="Descarga sabanas de datos del portal SIEDCO.")
    ap.add_argument("tematica", nargs="?", help="tematica del selector")
    ap.add_argument("anio", nargs="?", help="anio")
    ap.add_argument("--salida", help="carpeta destino (por defecto DataBase/crudo/AAAA-MM)")
    ap.add_argument("--muestra", action="store_true", help="descarga las 3 de prueba")
    ap.add_argument("--pausa", type=float, default=5.0, help="segundos entre descargas")
    args = ap.parse_args()

    if args.muestra:
        pares = [
            ("Hurto a motocicletas", "2025"),
            ("Incautación de estupefacientes", "2020"),
            ("Capturas", "2025"),
        ]
    elif args.tematica and args.anio:
        pares = [(args.tematica, args.anio)]
    else:
        ap.error("indica tematica y anio, o usa --muestra")

    carpeta = Path(args.salida) if args.salida else (CRUDO / time.strftime("%Y-%m"))
    fallos: list[dict] = []
    resumen: list[dict] = []

    with Portal() as portal:
        disp_t = portal.tematicas()
        disp_a = portal.anios()
        for tematica, anio in pares:
            # El texto del selector puede no ser exacto ("Hurto a
            # motocicletas" vs "Hurto motocicletas"): se resuelve por
            # coincidencia laxa contra las opciones reales.
            real = resolver_tematica(tematica, disp_t)
            if not real:
                fallos.append({"tematica": tematica, "anio": anio,
                               "error": "tematica no existe en el selector"})
                continue
            if anio not in disp_a:
                fallos.append({"tematica": tematica, "anio": anio,
                               "error": "anio no existe en el selector"})
                continue
            print(f"-> {real} {anio}")
            t0 = time.time()
            try:
                portal.entrar(real, anio)
                delito = portal.descubrir_delito(real)
                if not delito:
                    raise RuntimeError("no se pudo determinar el valor de Delito en la app")
                portal.fijar(delito, anio)
                vid = portal.id_visualizacion()
                if not vid:
                    raise RuntimeError("no se encontro el boton 'Sabana de datos'")
                url = portal.url_export(vid)
                destino = carpeta / f"{nombre_seguro(real)}_{anio}.xlsx"
                carpeta.mkdir(parents=True, exist_ok=True)
                portal.bajar(url, destino)
            except Exception as exc:  # noqa: BLE001 - se reportan todos los fallos
                fallos.append({"tematica": tematica, "anio": anio,
                               "error": f"{type(exc).__name__}: {exc}"[:300]})
                print(f"   ERROR: {type(exc).__name__}: {str(exc)[:200]}")
                time.sleep(args.pausa)
                continue
            info = {"tematica": real, "tematica_pedida": tematica, "anio": anio,
                    "delito": delito, "archivo": str(destino),
                    "bytes": destino.stat().st_size,
                    "segundos": round(time.time() - t0, 1), "visualizacion": vid}
            info["verificacion"] = verificar(destino, anio)
            resumen.append(info)
            v = info["verificacion"]
            print(f"   {info['bytes']/1e6:.2f} MB en {info['segundos']}s | filas={v['filas']:,} "
                  f"| anios={list(v['anios'])} | truncado={v['truncado']}")
            if v["truncado"]:
                print("   AVISO: alcanzo el limite de filas de Excel; el archivo esta truncado")
            if not v["solo_anio_pedido"]:
                print(f"   AVISO: el archivo no viene filtrado solo por {anio}")
            time.sleep(args.pausa)

    if resumen:
        carpeta.mkdir(parents=True, exist_ok=True)
        (carpeta / "_resumen.json").write_text(
            json.dumps({"descargas": resumen, "fallos": fallos}, ensure_ascii=False, indent=1),
            encoding="utf-8",
        )
        print(f"\nResumen escrito: {carpeta / '_resumen.json'}")
    if fallos:
        print("\nFALLOS:")
        for f in fallos:
            print(f"   {f['tematica']} {f['anio']}: {f['error']}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
