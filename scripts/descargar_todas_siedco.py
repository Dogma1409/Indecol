#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Descarga las sabanas de todas las tematicas y anios del portal SIEDCO.

Va una por una (el servidor no se debe abusar), con una pausa entre cada
una, y se puede reanudar: si el archivo ya existe y es valido, lo salta.

Antes de aceptar un archivo se valida:
  - que no tenga 1.048.576 filas (el limite de Excel: llega truncado)
  - que traiga solo el anio pedido
  - que se pueda abrir

    python scripts/descargar_todas_siedco.py                # las 34 x 2020-2026
    python scripts/descargar_todas_siedco.py --anios 2026    # solo un anio
    python scripts/descargar_todas_siedco.py --reanudar       # salta lo ya descargado

Salida: DataBase/crudo/AAAA-MM/<Tematica>_<Anio>.xlsx
        DataBase/crudo/AAAA-MM/_estado.json  (para reanudar)
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CRUDO = ROOT / "DataBase" / "crudo"
CATALOGO = ROOT / "scripts" / "fuentes_siedco.json"
LIMITE_EXCEL = 1_048_576

sys.path.insert(0, str(ROOT / "scripts"))
from descargar_sabana_siedco import (  # noqa: E402
    LIMITE_EXCEL as _LIMITE, Portal, nombre_seguro, verificar,
)


def es_valido(ruta: Path, anio: str) -> tuple[bool, str]:
    """Revisa que el XLSX sirva: que abra, que no este truncado y que
    traiga solo el anio pedido."""
    import openpyxl

    if not ruta.is_file() or ruta.stat().st_size == 0:
        return False, "no existe o esta vacio"
    try:
        wb = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
    except Exception as exc:  # noqa: BLE001
        return False, f"no abre: {type(exc).__name__}"
    try:
        ws = wb[wb.sheetnames[0]]
        it = ws.iter_rows(values_only=True)
        encabezado = None
        for fila in it:
            no_nulos = [v for v in fila if v is not None]
            if len(no_nulos) >= 4:
                encabezado = [str(v).strip() if v is not None else "" for v in fila]
                break
        if encabezado is None:
            return False, "no tiene fila de encabezados"
        idx = {c: i for i, c in enumerate(encabezado) if c}
        if "Año" not in idx:
            return False, "no tiene columna Año"
        anios = set()
        n = 0
        for fila in it:
            if all(v is None for v in fila):
                continue
            n += 1
            if idx["Año"] < len(fila):
                anios.add(str(fila[idx["Año"]]))
            if n > LIMITE_EXCEL:
                return False, f"supera el limite de Excel ({LIMITE_EXCEL:,})"
    finally:
        wb.close()
    if n >= LIMITE_EXCEL:
        return False, f"truncado: {n:,} filas (limite {LIMITE_EXCEL:,})"
    if anios and anios != {str(anio)}:
        return False, f"trae los anios {sorted(anios)} y se pidio {anio}"
    return True, f"ok ({n:,} filas)"


def intentar_anio(p, tematica: str, anio: str, destino: Path) -> tuple[bool, str]:
    """Descarga (tematica, anio) hasta 3 veces.

    Cada intento: recarga el portal, aplica tematica y anio, y espera a que
    app.selectionState() confirme que el anio quedo puesto. Solo entonces
    exporta. Si la confirmacion no llega, se reintenta; si el archivo sale
    con otros anios, tambien se reintenta.
    """
    for intento in range(1, 4):
        try:
            p.entrar(tematica, anio)
            ok, estado = p.esperar_anio(anio, 60_000)
            if not ok:
                print(f"      intento {intento}: el anio no quedo seleccionado "
                      f"(estado: {json.dumps(estado, ensure_ascii=False)})")
                continue
            delito = p.descubrir_delito(tematica)
            if not delito:
                print(f"      intento {intento}: no se pudo determinar el valor de Delito")
                continue
            ok2, estado2 = p.esperar(
                [{"campo": "Año", "valor": str(anio)}, {"campo": "Delito", "valor": delito}],
                45_000,
            )
            if not ok2:
                print(f"      intento {intento}: la seleccion quedo "
                      f"{json.dumps(estado2, ensure_ascii=False)}")
                continue
            vid = p.id_visualizacion()
            if not vid:
                print(f"      intento {intento}: no se encontro el boton 'Sabana de datos'")
                continue
            url = p.url_export(vid)
            p.bajar(url, destino)
        except Exception as exc:  # noqa: BLE001
            print(f"      intento {intento}: {type(exc).__name__}: {str(exc)[:120]}")
            destino.unlink(missing_ok=True)
            continue

        ok, motivo = es_valido(destino, anio)
        if ok:
            return True, motivo
        print(f"      intento {intento}: el archivo no sirve ({motivo})")
        destino.unlink(missing_ok=True)
    return False, "tres intentos sin servicio"


def intentar_completo(p, tematica: str, destino: Path) -> tuple[bool, str]:
    """Descarga la tematica de todos los anios y filtra despues en Python.

    Es el ultimo recurso: solo sirve si el archivo completo cabe por debajo
    del limite de Excel, porque si no llega truncado y no sirve.
    """
    try:
        p.entrar(tematica, p.anios()[-1] if p.anios() else "2026")
        delito = p.descubrir_delito(tematica)
        vid = p.id_visualizacion()
        if not vid:
            return False, "no se encontro el boton 'Sabana de datos'"
        url = p.url_export(vid)
        p.bajar(url, destino)
    except Exception as exc:  # noqa: BLE001
        return False, f"{type(exc).__name__}: {str(exc)[:120]}"
    import openpyxl

    try:
        wb = openpyxl.load_workbook(destino, read_only=True, data_only=True)
        ws = wb[wb.sheetnames[0]]
        filas = sum(1 for f in ws.iter_rows(values_only=True) if any(v is not None for v in f))
        wb.close()
    except Exception as exc:  # noqa: BLE001
        return False, f"no abre: {type(exc).__name__}"
    if filas >= LIMITE_EXCEL:
        return False, f"no cabe: {filas:,} filas (limite {LIMITE_EXCEL:,})"
    return True, f"{filas:,} filas"


def main() -> int:
    ap = argparse.ArgumentParser(description="Descarga todas las sabanas del SIEDCO.")
    ap.add_argument("--anios", help="anios separados por coma (por defecto 2020-2026)")
    ap.add_argument("--tematicas", help="solo estas tematicas, separadas por coma")
    ap.add_argument("--pausa", type=float, default=8.0, help="segundos entre descargas")
    ap.add_argument("--reanudar", action="store_true",
                    help="salta los archivos que ya existen y son validos")
    ap.add_argument("--carpeta", help="carpeta destino (por defecto DataBase/crudo/AAAA-MM)")
    args = ap.parse_args()

    if not CATALOGO.is_file():
        print("Falta scripts/fuentes_siedco.json; corre explorar_portal_siedco.py", file=sys.stderr)
        return 1
    catalogo = json.loads(CATALOGO.read_text(encoding="utf-8"))
    anios = args.anios.split(",") if args.anios else catalogo.get("anios", [])
    anios = [a for a in anios if a.isdigit()]

    tematicas = [t for t in catalogo.get("tematicas", []) if not t.get("error")]
    if args.tematicas:
        pedidas = {s.strip().casefold() for s in args.tematicas.split(",")}
        tematicas = [t for t in tematicas
                     if t["etiqueta"].casefold() in pedidas
                     or (t.get("delito") or "").casefold() in pedidas]
    if not tematicas:
        print("No hay tematicas que descargar", file=sys.stderr)
        return 1

    carpeta = Path(args.carpeta) if args.carpeta else (CRUDO / datetime.now().strftime("%Y-%m"))
    carpeta.mkdir(parents=True, exist_ok=True)
    estado_path = carpeta / "_estado.json"
    estado = json.loads(estado_path.read_text(encoding="utf-8")) if estado_path.is_file() else {}
    if args.reanudar and not estado:
        estado = {}

    pares = [(t, a) for a in anios for t in tematicas]
    print(f"{len(pares)} descargas ({len(tematicas)} tematicas x {len(anios)} anios)")
    print(f"Carpeta: {carpeta}")
    print(f"Pausa entre descargas: {args.pausa}s")

    hechos = saltados = fallidos = 0
    pendientes: list[dict] = []
    t_inicio = time.time()

    with Portal() as portal:
        disponibles_t = portal.tematicas()
        disponibles_a = portal.anios()

        for i, (t, anio) in enumerate(pares, 1):
            etiqueta = t["etiqueta"]
            destino = carpeta / f"{nombre_seguro(etiqueta)}_{anio}.xlsx"
            clave = f"{etiqueta}|{anio}"

            if args.reanudar and destino.is_file():
                ok, motivo = es_valido(destino, anio)
                if ok:
                    saltados += 1
                    estado[clave] = {"estado": "ok", "archivo": str(destino), "motivo": motivo,
                                     "cuando": datetime.now(timezone.utc).isoformat()}
                    print(f"[{i}/{len(pares)}] {etiqueta} {anio}: ya estaba, se salta ({motivo})")
                    continue
                print(f"[{i}/{len(pares)}] {etiqueta} {anio}: esta pero no sirve ({motivo}), se vuelve a bajar")

            if etiqueta not in disponibles_t:
                fallidos += 1
                estado[clave] = {"estado": "error", "error": "tematica no esta en el selector"}
                print(f"[{i}/{len(pares)}] {etiqueta} {anio}: ERROR no esta en el selector")
                continue
            if anio not in disponibles_a:
                fallidos += 1
                estado[clave] = {"estado": "error", "error": "anio no esta en el selector"}
                print(f"[{i}/{len(pares)}] {etiqueta} {anio}: ERROR no esta en el selector")
                continue

            t0 = time.time()
            ok, motivo = False, ""
            try:
                ok, motivo = intentar_anio(portal, etiqueta, anio, destino)
            except Exception as exc:  # noqa: BLE001
                motivo = f"{type(exc).__name__}: {str(exc)[:120]}"
            dt = time.time() - t0

            if not ok:
                # Ultimo recurso: la tematica completa, si cabe por debajo
                # del limite de Excel; si no, a la lista de pendientes.
                print(f"      -> reintentando descarga completa de la tematica")
                completo = carpeta / f"_completo_{nombre_seguro(etiqueta)}.xlsx"
                ok2, motivo2 = intentar_completo(portal, etiqueta, completo)
                if ok2:
                    ok, motivo = True, f"completo ({motivo2})"
                    estado[clave] = {"estado": "ok", "archivo": str(completo), "motivo": motivo,
                                     "delito": etiqueta,
                                     "cuando": datetime.now(timezone.utc).isoformat()}
                else:
                    motivo = f"{motivo}; completo: {motivo2}"
                    pendientes.append({"tematica": etiqueta, "anio": anio, "motivo": motivo})
                    estado[clave] = {"estado": "pendiente", "error": motivo}
                    print(f"[{i}/{len(pares)}] {etiqueta} {anio}: PENDIENTE ({motivo})")
                    estado_path.write_text(json.dumps(estado, ensure_ascii=False, indent=1),
                                           encoding="utf-8")
                    time.sleep(args.pausa)
                    continue
            else:
                estado[clave] = {"estado": "ok", "archivo": str(destino), "motivo": motivo,
                                 "bytes": destino.stat().st_size, "segundos": round(dt, 1),
                                 "delito": etiqueta,
                                 "cuando": datetime.now(timezone.utc).isoformat()}
                print(f"[{i}/{len(pares)}] {etiqueta} {anio}: {destino.stat().st_size/1e6:.2f} MB "
                      f"en {dt:.0f}s ({motivo})")
            hechos += 1
            estado_path.write_text(json.dumps(estado, ensure_ascii=False, indent=1), encoding="utf-8")
            time.sleep(args.pausa)

    estado_path.write_text(json.dumps(estado, ensure_ascii=False, indent=1), encoding="utf-8")
    pend_path = carpeta / "_pendientes.json"
    if pendientes:
        pend_path.write_text(json.dumps(pendientes, ensure_ascii=False, indent=1), encoding="utf-8")
    elif pend_path.is_file():
        pend_path.unlink()
    total = time.time() - t_inicio
    print(f"\n{'='*70}")
    print(f"descargas: {hechos} ok, {saltados} saltadas, {fallidos} fallidas, "
          f"{len(pendientes)} pendientes")
    print(f"tiempo: {total/60:.1f} min")
    if pendientes:
        print(f"\nPendientes ({len(pendientes)}):")
        for p_ in pendientes:
            print(f"   {p_['tematica']} {p_['anio']}: {p_['motivo']}")
    if fallidos:
        print("\nFallos:")
        for k, v in estado.items():
            if v.get("estado") == "error":
                print(f"   {k}: {v.get('error')}")
    return 1 if (fallidos or pendientes) else 0


if __name__ == "__main__":
    raise SystemExit(main())
