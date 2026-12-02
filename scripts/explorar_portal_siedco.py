#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Explora el portal de datos SIEDCO y deja el catalogo de fuentes en
scripts/fuentes_siedco.json.

El portal es una aplicacion Qlik Sense embebida en Angular: no hay una URL
por delito, hay un selector de tematica, uno de anio y un boton
"Sabana de datos". Este script reproduce ese camino con Playwright y anota,
para cada tematica:

  - el texto del selector tal como aparece
  - el valor REAL del campo Delito en la app Qlik (qSelected)
  - la vista que abre (Delito u Operativo)
  - el id de la visualizacion que exporta la sabana
  - los anios disponibles

Ojo con dos detalles que costaron tiempo:

1. El valor de 'Delito' NO es el texto del selector. El portal trae una
   tabla estatica (js/Component/wellcomepage/wellcomepage.js) con los
   valores, pero varios no coinciden con los de la app (por ejemplo, la
   real es 'INCAUTACIÓN DE ESTUPEFACIENTES', con tilde, y no
   'INCAUTACION ESTUPEFACIENTES'). Por eso el valor se descubre en vivo
   con field('Delito').selectMatch() y se lee el qSelected.

2. La exportacion hereda el estado de seleccion del momento en que se
   pide. Hay que fijar Delito y Año explicitamente y esperar a que se
   apliquen; si no, el archivo sale con todos los años (y truncado por el
   limite de filas de Excel).

Despues compara el catalogo con los 34 delitos de DataBase/hecho.csv.

    python scripts/explorar_portal_siedco.py                 # usa el cache
    python scripts/explorar_portal_siedco.py --refrescar      # vuelve a explorar

Salida: scripts/fuentes_siedco.json
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "scripts" / "fuentes_siedco.json"
HECHO = ROOT / "DataBase" / "hecho.csv"

PORTAL = "https://portalsiedco.policia.gov.co:4443/extensions/PortalPublico/index.html"
CHROME = Path.home() / ".cache/ms-playwright/chromium-1243/chrome-linux64/chrome"

# App Qlik: leer el estado de seleccion y el valor real de un campo.
JS_SELECCION = """() => {
  let sc = null;
  try { sc = angular.element(document.querySelector('div.btn-excel')).scope(); } catch(e) {}
  let root = sc;
  for (let i=0;i<8 && root;i++) { if (root._thisCurrentApp) break; root = root.$parent; }
  const app = root && root._thisCurrentApp;
  if (!app) return {error: 'sin app Qlik'};
  const st = app.selectionState();
  return {selections: (st.selections||[]).map(s => ({campo: s.fieldName, q: s.qSelected}))};
}"""

JS_BUSCAR_VALOR = """async (arg) => {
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
  // Se escoge el candidato mas parecido a la etiqueta del selector.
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

JS_ID_VISUALIZACION = """() => {
  const b = document.querySelector('div.btn-excel');
  return b ? (b.getAttribute('ng-click')||'').split("'")[1] : null;
}"""


def normalizar(texto: str) -> str:
    """Minúsculas, sin tildes, sin espacios dobles. Para comparar nombres."""
    plano = unicodedata.normalize("NFKD", str(texto or ""))
    plano = "".join(c for c in plano if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", plano.replace("\xa0", " ")).strip().casefold()


def sin_tildes(texto: str) -> str:
    plano = unicodedata.normalize("NFKD", str(texto or ""))
    return "".join(c for c in plano if not unicodedata.combining(c))


def patron_de(etiqueta: str) -> str:
    """Patron glob para que selectMatch encuentre el valor real del campo.

    Se excluyen las palabras genericas ('delitos', 'de', 'accidentes') porque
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


def leer_delitos_base() -> list[str]:
    """Los 34 delitos distintos de DataBase/hecho.csv."""
    if not HECHO.is_file():
        print(f"AVISO: no existe {HECHO}; no se puede comparar", file=sys.stderr)
        return []
    vistos: set[str] = set()
    with HECHO.open(encoding="utf-8-sig", newline="") as fh:
        for fila in csv.DictReader(fh):
            d = (fila.get("delito") or "").strip()
            if d:
                vistos.add(d)
    return sorted(vistos)


def explorar(pausas: float = 2.0) -> dict:
    """Recorre el portal con Playwright y devuelve el catalogo de fuentes."""
    from playwright.sync_api import sync_playwright

    exe = str(CHROME) if CHROME.exists() else None
    catalogo: dict = {
        "portal": PORTAL,
        "generado": time.strftime("%Y-%m-%d %H:%M:%S"),
        "nota": (
            "El portal SIEDCO no publica una URL por delito: es una app Qlik Sense "
            "con selectores. La 'URL' de cada entrada es la ruta de la vista y el id "
            "de la visualizacion que genera la sabana. El valor de 'Delito' es el de "
            "la app Qlik, que no siempre coincide con el texto del selector."
        ),
        "anios": [],
        "tematicas": [],
    }

    with sync_playwright() as p:
        navegador = p.chromium.launch(
            headless=True, args=["--no-sandbox"], executable_path=exe
        )
        ctx = navegador.new_context(
            viewport={"width": 1600, "height": 1000},
            ignore_https_errors=True,
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
            locale="es-CO",
            accept_downloads=True,
        )
        pagina = ctx.new_page()
        pagina.goto(PORTAL, wait_until="domcontentloaded", timeout=90_000)
        pagina.wait_for_timeout(7_000)

        catalogo["anios"] = pagina.eval_on_selector(
            "#añosCombo",
            "s => Array.from(s.options).map(o => o.text.trim()).filter(t => /^\\d{4}$/.test(t))",
        )
        # El portal usa espacio duro en 'Secuestro simple'. Se guardan las dos
        # formas: la cruda, para poder elegir la opcion del selector, y la
        # normalizada, que es la que va al archivo (para no dejar caracteres
        # raros en el JSON).
        temas_crudo = pagina.eval_on_selector(
            "#tematicasCombo",
            "s => Array.from(s.options).map(o => o.text.trim())"
            ".filter(t => t && !/^Seleccione/.test(t))",
        )
        temas = [t.replace("\xa0", " ") for t in temas_crudo]

        # Se entra una vez a la app (con la primera tematica) y desde ahi se
        # recorren todas las tematicas con la app viva.
        pagina.select_option("#tematicasCombo", label=temas_crudo[0])
        pagina.wait_for_timeout(2_500)
        pagina.select_option("#añosCombo", label=catalogo["anios"][0])
        pagina.wait_for_timeout(3_000)
        pagina.locator("button.btn-enter").click()
        pagina.wait_for_timeout(14_000)

        for etiqueta in temas:
            time.sleep(pausas)
            patron = patron_de(etiqueta)
            info = pagina.evaluate(
                JS_BUSCAR_VALOR, {"patron": patron, "etiqueta": etiqueta}
            )
            viz = pagina.evaluate(JS_ID_VISUALIZACION)
            ruta = pagina.evaluate("() => location.hash")
            valor = info.get("valor")
            catalogo["tematicas"].append({
                "etiqueta": etiqueta,
                "delito": valor,
                "patron_busqueda": patron,
                "visualizacion": viz,
                "ruta": ruta,
                "url": PORTAL.split("#")[0] + (ruta or ""),
                "vista": (ruta or "").rsplit("/", 1)[-1],
                "error": info.get("error"),
            })
            estado = "OK" if valor else "SIN VALOR"
            print(f"   {etiqueta:45} -> {valor!r} [{estado}]")

        navegador.close()
    return catalogo


def comparar(catalogo: dict, delitos_base: list[str]) -> dict:
    """Cruza las tematicas del portal con los 34 delitos de la base."""
    base_norm = {normalizar(d): d for d in delitos_base}
    # index por el valor real del portal y por su etiqueta
    portal_por_valor = {
        normalizar(t["delito"]): t for t in catalogo["tematicas"] if t.get("delito")
    }
    portal_por_etiqueta = {
        normalizar(t["etiqueta"]): t for t in catalogo["tematicas"]
    }

    coinciden, cambian, faltan = [], [], []
    for d in delitos_base:
        n = normalizar(d)
        if n in portal_por_valor:
            t = portal_por_valor[n]
            coinciden.append({
                "delito_base": d,
                "delito_portal": t["delito"],
                "etiqueta_portal": t["etiqueta"],
            })
            continue
        # El valor del portal puede diferir en palabras (p.ej. 'HURTO A
        # AUTOMOTORES' vs 'HURTO AUTOMOTORES'): se busca por coincidencia laxa.
        par = None
        for k, t in portal_por_valor.items():
            if not k:
                continue
            if set(k.split()) <= set(n.split()) or set(n.split()) <= set(k.split()):
                par = t
                break
        if par is None:
            par = portal_por_etiqueta.get(n)
        if par is not None:
            cambian.append({
                "delito_base": d,
                "delito_portal": par.get("delito"),
                "etiqueta_portal": par["etiqueta"],
            })
        else:
            faltan.append({"delito_base": d})

    usados = {normalizar(t.get("delito") or "") for t in catalogo["tematicas"]}
    sobra = [
        t["etiqueta"] for t in catalogo["tematicas"]
        if normalizar(t.get("delito") or "") not in base_norm
        and normalizar(t.get("delito") or "") not in usados - {""}
    ]
    return {
        "delitos_base": len(delitos_base),
        "tematicas_portal": len(catalogo["tematicas"]),
        "coinciden": coinciden,
        "cambian_de_nombre": cambian,
        "faltan_en_el_portal": faltan,
        "tematicas_sin_equivalente": sobra,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Explora el portal SIEDCO.")
    ap.add_argument("--refrescar", action="store_true", help="vuelve a explorar el portal")
    ap.add_argument("--pausa", type=float, default=2.0, help="segundos entre tematicas")
    args = ap.parse_args()

    catalogo = None
    if OUT.is_file() and not args.refrescar:
        catalogo = json.loads(OUT.read_text(encoding="utf-8"))
        print(f"Usando el catalogo guardado: {OUT}")
    else:
        print(f"Explorando {PORTAL} ...")
        catalogo = explorar(pausas=args.pausa)

    delitos = leer_delitos_base()
    catalogo["comparacion_con_hecho_csv"] = comparar(catalogo, delitos)
    OUT.write_text(json.dumps(catalogo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Escrito: {OUT}")

    comp = catalogo["comparacion_con_hecho_csv"]
    print(f"\nDelitos en hecho.csv: {comp['delitos_base']}")
    print(f"Tematicas en el portal: {comp['tematicas_portal']}")
    print(f"Coinciden exactamente: {len(comp['coinciden'])}")
    print(f"Cambian de nombre: {len(comp['cambian_de_nombre'])}")
    for c in comp["cambian_de_nombre"]:
        print(f"   {c['delito_base']:42} <-> {c['delito_portal']}")
    print(f"Faltan en el portal: {len(comp['faltan_en_el_portal'])}")
    for c in comp["faltan_en_el_portal"]:
        print(f"   {c['delito_base']}")
    sin_valor = [t["etiqueta"] for t in catalogo["tematicas"] if not t.get("delito")]
    if sin_valor:
        print(f"Sin valor en la app ({len(sin_valor)}): {', '.join(sin_valor)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
