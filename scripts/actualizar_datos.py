"""Replace the years found in the SIEDCO workbooks inside the source CSVs.

Run from the project root:
    python scripts/actualizar_datos.py "Delitos Actualizar"

Every *.xlsx in the folder is one crime exported from the SIEDCO portal. The
years present in those workbooks are removed from DataBase/Delitos_final.csv
and DataBase/Delitos_final_original.csv and the converted rows take their
place. The rest of the file is copied byte by byte. Afterwards run
scripts/corregir_datos.py (it fixes places) and then the other generators.

Needs openpyxl (pip install openpyxl).
"""

from __future__ import annotations

import csv
import io
import os
import sys
import unicodedata
from collections import Counter
from pathlib import Path

import openpyxl

from generar_catalogo import SOURCE

ORIGINAL = SOURCE.with_name(f"{SOURCE.stem}_original.csv")
DAYS = {"lun.": "LUNES", "mar.": "MARTES", "mié.": "MIERCOLES", "jue.": "JUEVES",
        "vie.": "VIERNES", "sáb.": "SABADO", "dom.": "DOMINGO"}
MONTHS = {"ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO",
          "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"}
# department names the portal writes differently from the CSV
DEPARTMENT_ALIAS = {"BOGOTA": "BOGOTA D.C", "VALLE": "VALLE DEL CAUCA"}
# crimes whose vehicle goes in "vehiculo" (the others use clase_bien + tipo_bien)
VEHICLE_COLUMN = {"HURTO A MOTOCICLETAS", "AUTOMOTORES RECUPERADOS"}


def plain(value) -> str:
    if value is None:
        return ""
    text = unicodedata.normalize("NFD", str(value))
    return "".join(c for c in text if unicodedata.category(c) != "Mn").upper().strip()


def number(value: float) -> str:
    return repr(float(value))


def read_workbooks(folder: Path) -> list[dict]:
    rows: list[dict] = []
    files = sorted(folder.glob("*.xlsx"))
    if not files:
        raise SystemExit(f"No hay archivos .xlsx en {folder}")
    for file in files:
        sheet = openpyxl.load_workbook(file, read_only=True, data_only=True).worksheets[0]
        lines = sheet.iter_rows(values_only=True)
        header = [plain(h) for h in next(lines)]
        at = {name: i for i, name in enumerate(header)}
        for number_, line in enumerate(lines, 2):
            if all(v is None for v in line):
                continue
            get = lambda name: line[at[name]] if name in at else None
            quantity = get("CANTIDAD")
            if not isinstance(quantity, (int, float)) or quantity < 0:
                raise ValueError(f"{file.name} fila {number_}: cantidad inválida {quantity!r}")
            month = plain(get("MES"))
            day = DAYS.get(str(get("DIA")).strip().lower())
            if month not in MONTHS or day is None:
                raise ValueError(f"{file.name} fila {number_}: mes o día inesperado")
            rows.append({
                "file": file.name, "delito": plain(get("TEMATICA")), "year": str(int(get("ANO"))),
                "month": month, "department": DEPARTMENT_ALIAS.get(plain(get("DEPARTAMENTO")), plain(get("DEPARTAMENTO"))),
                "code": str(get("CODIGO DANE")).strip()[:5].zfill(5),
                "municipality": plain(get("MUNICIPIO")), "age": plain(get("AGRUPA EDAD PERSONA")),
                "gender": plain(get("GENERO")), "zone": plain(get("ZONA")), "day": day,
                "conduct": plain(get("DESCRIPCION CONDUCTA")), "site": plain(get("CLASE DE SITIO")),
                "kind": plain(get("CLASE BIEN")), "unit": plain(get("UNIDAD MEDIDA")),
                "weapons": plain(get("ARMAS / MEDIOS")), "asset": plain(get("TIPO BIEN")),
                "quantity": quantity,
            })
    return rows


def to_line(row: list[str], ending: str) -> str:
    buffer = io.StringIO()
    csv.writer(buffer, lineterminator=ending).writerow(row)
    return buffer.getvalue()


def build_rows(rows: list[dict], theme_of: dict, region_of: dict, columns: list[str]) -> list[list[str]]:
    result = []
    for r in rows:
        delito = r["delito"]
        if delito not in theme_of:
            raise ValueError(f"Delito desconocido: {delito} ({r['file']})")
        if r["department"] not in region_of:
            raise ValueError(f"Departamento desconocido: {r['department']} ({r['file']})")
        is_drug = delito == "INCAUTACION DE ESTUPEFACIENTES"
        age = r["age"]
        if age in ("", "-"):
            age = "NO IDENTIFICADO" if delito == "INJURIA Y CALUMNIA" else "NO REPORTADO"
        municipality = r["municipality"] if r["municipality"] != "-" else "NO REPORTADO"
        vehicle = r["kind"] if delito in VEHICLE_COLUMN else ""
        kind = "" if delito in VEHICLE_COLUMN else r["kind"]
        asset = "" if delito in VEHICLE_COLUMN else r["asset"]
        value = {
            "tematica": theme_of[delito], "delito": delito, "año": r["year"], "mes": r["month"],
            "departamento": r["department"], "codigo_dane": r["code"], "municipio": municipality,
            "edad": age, "genero": r["gender"] or "NO REPORTADO", "zona": r["zone"], "dia": r["day"],
            "descripcion_conducta": r["conduct"], "cantidad": number(r["quantity"]),
            "region": region_of[r["department"]], "clase_sitio": r["site"], "clase_bien": kind,
            "unidad": r["unit"], "armas_medios": r["weapons"], "tipo_bien": asset,
            "vehiculo": vehicle, "casos": number(0 if is_drug else r["quantity"]),
            "cantidad_incautada": number(r["quantity"] if is_drug else 0),
        }
        result.append([value[c] for c in columns])
    return result


def replace_years(target: Path, years: set[str], rows: list[dict]) -> tuple[Counter, Counter]:
    temporary = target.with_suffix(".tmp")
    removed: Counter = Counter()
    theme_of: dict = {}
    region_of: dict = {}
    with target.open("r", encoding="utf-8", newline="") as source, \
            temporary.open("w", encoding="utf-8", newline="") as out:
        header = source.readline()
        out.write(header)
        columns = next(csv.reader([header.lstrip("﻿")]))
        ending = header[len(header.rstrip("\r\n")):]
        at = {c: i for i, c in enumerate(columns)}
        for line in source:
            row = next(csv.reader([line]))
            theme_of.setdefault(row[at["delito"]], row[at["tematica"]])
            if row[at["departamento"]] and row[at["region"]]:
                region_of.setdefault(row[at["departamento"]], row[at["region"]])
            if row[at["año"]] in years:
                removed[row[at["año"]]] += 1
                continue
            out.write(line)
        new_rows = build_rows(rows, theme_of, region_of, columns)
        for row in new_rows:
            out.write(to_line(row, ending))
    os.replace(temporary, target)
    return removed, Counter(r[at["año"]] for r in new_rows)


def main() -> None:
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else "Delitos Actualizar")
    rows = read_workbooks(folder)
    years = {r["year"] for r in rows}
    print(f"{len(rows):,} filas de {len({r['file'] for r in rows})} archivos; años {sorted(years)}")
    for target in (SOURCE, ORIGINAL):
        if not target.exists():
            continue
        removed, added = replace_years(target, years, rows)
        print(f"{target.name}: quitó {dict(removed)}; agregó {dict(added)}")


if __name__ == "__main__":
    main()
