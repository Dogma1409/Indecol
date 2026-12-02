"""
De donde salen las 67.098 filas con es_duplicado=1 de la base actual?

Prueba varias claves logicas sobre los datos consolidados y dice cuantas
filas repetiria cada una. La clave que de cerca las 67.098 (sobre 4.429.202
filas) es la que uso el pipeline original.

    python scripts/analizar_duplicados.py --delitos.csv DataBase/Delitos.csv
"""

from __future__ import annotations

import argparse
import collections
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HECHO = ROOT / "DataBase" / "hecho.csv"

COLS = ["tematica", "delito", "año", "mes", "departamento", "codigo_dane", "municipio",
        "edad", "genero", "zona", "dia", "descripcion_conducta", "cantidad", "region",
        "clase_sitio", "clase_bien", "unidad", "armas_medios", "tipo_bien", "vehiculo",
        "casos", "cantidad_incautada"]

# Claves candidatas, de mas a menos restrictiva.
CLAVES = {
    "22 columnas (todo)": COLS,
    "sin es_duplicado, sin tematica": [c for c in COLS if c != "tematica"],
    "sin tematica ni delito": [c for c in COLS if c not in ("tematica", "delito")],
    "sin tematica, delito ni cantidad": [c for c in COLS
                                          if c not in ("tematica", "delito", "cantidad", "casos")],
    "dimension (19)": [c for c in COLS if c not in ("cantidad", "casos", "cantidad_incautada")],
    "12 columnas logicas": ["delito", "año", "mes", "departamento", "codigo_dane",
                             "municipio", "edad", "genero", "zona", "dia",
                             "descripcion_conducta", "clase_sitio"],
    "sin casos ni cantidad (20)": [c for c in COLS if c not in ("casos", "cantidad")],
    "delito+año+mes+municipio": ["delito", "año", "mes", "municipio"],
    "delito+año+mes": ["delito", "año", "mes"],
}


def main() -> int:
    ap = argparse.ArgumentParser(description="Analiza de donde salen los duplicados.")
    ap.add_argument("--delitos", help="DataBase/Delitos.csv para medir (por defecto la base)")
    ap.add_argument("--max", type=int, default=0, help="limite de filas a leer")
    args = ap.parse_args()

    ruta = Path(args.delitos) if args.delitos else HECHO
    if not ruta.is_file():
        print(f"No existe {ruta}", file=sys.stderr)
        return 1
    print(f"Fuente: {ruta}")

    filas = []
    with ruta.open(encoding="utf-8-sig", newline="") as fh:
        for i, f in enumerate(csv.DictReader(fh)):
            if args.max and i >= args.max:
                break
            filas.append(f)
    print(f"filas leidas: {len(filas):,}")

    ya_marcadas = sum(1 for f in filas if f.get("es_duplicado") == "1")
    if ya_marcadas:
        print(f"filas que ya vienen con es_duplicado=1: {ya_marcadas:,}")

    print(f"\n{'='*88}")
    print("Cuantas filas repetiria cada clave logica")
    print("=" * 88)
    for nombre, cols in CLAVES.items():
        c = collections.Counter(tuple(f.get(x, "") for x in cols) for f in filas)
        rep = sum(v - 1 for v in c.values() if v > 1)
        grupos = sum(1 for v in c.values() if v > 1)
        pct = rep / len(filas) * 100 if filas else 0
        print(f"   {nombre:36} {rep:>9,} repetidas ({pct:5.2f}%) en {grupos:>8,} grupos")

    # Si el archivo trae el marcador, que clave lo reproduce?
    if ya_marcadas:
        print(f"\n{'='*88}")
        print("Que clave reproduce el es_duplicado que ya viene (se marcan {ya_marcadas:,} filas)")
        print("=" * 88)
        marcados = [f for f in filas if f.get("es_duplicado") == "1"]
        no_marcados = [f for f in filas if f.get("es_duplicado") != "1"]
        for nombre, cols in CLAVES.items():
            cn = collections.Counter(tuple(f.get(x, "") for x in cols) for f in no_marcados)
            cm = collections.Counter(tuple(f.get(x, "") for x in cols) for f in marcados)
            # Un marcador bien puesto: toda fila marcada comparte clave con
            # alguna no marcada, y hay mas no marcadas que marcadas.
            pares = sum(min(v, cm[k]) for k, v in cn.items())
            print(f"   {nombre:36} {pares:>9,} de {len(marcados):,} marcadas emparejan "
                  f"({pares/len(marcados)*100:5.1f}%)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
