"""Fix the place errors of the source CSV.

Run from the project root before the other generators:
    python scripts/corregir_datos.py

Only codigo_dane, departamento and region are touched:
    1. two municipalities written with the DANE code of another one
    2. a department (and region) that is missing or contradicts the DANE code

The first run keeps the untouched file as DataBase/Delitos_final_original.csv.
Running it again on a fixed file changes nothing.
"""

from __future__ import annotations

import csv
import io
import os
import re
from collections import Counter

from generar_catalogo import DEPARTMENT_NAMES, DEPARTMENT_REGION_BY_CODE, SOURCE
from generar_descargas import source_department

BACKUP = SOURCE.with_name(f"{SOURCE.stem}_original.csv")
TEMPORARY = SOURCE.with_suffix(".tmp")
# (code written in the source, municipality) -> official DANE code of that municipality
WRONG_CODES = {
    ("25758", "JAMUNDI"): "76364",  # 25758 is Sopó
    ("86001", "VALLE DEL GUAMUEZ"): "86865",  # 86001 is Mocoa
}


def to_line(row: list[str], ending: str) -> str:
    buffer = io.StringIO()
    csv.writer(buffer, lineterminator=ending).writerow(row)
    return buffer.getvalue()


def main() -> None:
    changes: Counter = Counter()
    changed_rows = 0
    with SOURCE.open("r", encoding="utf-8", newline="") as source, \
            TEMPORARY.open("w", encoding="utf-8", newline="") as target:
        header = source.readline()
        target.write(header)
        columns = next(csv.reader([header.lstrip("﻿")]))
        code_at, department_at, municipality_at, region_at = (
            columns.index(name)
            for name in ("codigo_dane", "departamento", "municipio", "region")
        )
        for number, line in enumerate(source, 2):
            row = next(csv.reader([line]))
            if len(row) != len(columns):
                raise ValueError(f"Línea {number}: número de columnas inesperado")
            before = (row[code_at], row[department_at], row[region_at])
            municipality = row[municipality_at]
            code = WRONG_CODES.get((row[code_at], municipality), row[code_at])
            row[code_at] = code
            # without a municipality the code says nothing reliable about the place
            if (municipality != "NO REPORTADO" and re.fullmatch(r"\d{5}", code)
                    and code[:2] in DEPARTMENT_NAMES):
                row[department_at] = source_department(code[:2])
                row[region_at] = DEPARTMENT_REGION_BY_CODE[code[:2]].upper()
            after = (row[code_at], row[department_at], row[region_at])
            if after == before:
                target.write(line)
                continue
            changed_rows += 1
            changes[(municipality, before, after)] += 1
            target.write(to_line(row, line[len(line.rstrip("\r\n")):]))

    if not changed_rows:
        TEMPORARY.unlink()
        print(f"{SOURCE.name}: no hay nada que corregir.")
        return
    if BACKUP.exists():
        os.replace(TEMPORARY, SOURCE)
    else:
        os.replace(SOURCE, BACKUP)
        os.replace(TEMPORARY, SOURCE)
    for (municipality, before, after), rows in changes.most_common():
        print(f"{rows:>6,}  {municipality}: {' / '.join(before)} -> {' / '.join(after)}")
    print(f"{SOURCE.name}: {changed_rows:,} filas corregidas. Original: {BACKUP.name}")


if __name__ == "__main__":
    main()
