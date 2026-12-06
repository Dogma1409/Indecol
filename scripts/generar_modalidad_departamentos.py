"""Build the details of each department for the web dashboard, and the urban and rural population.

Run from the project root after scripts/generar_catalogo.py and scripts/generar_perfiles.py:
    python scripts/generar_modalidad_departamentos.py

Several parts of the web dashboard (the pages «Tiempo» and «Modalidad» and the gender and age
of the «Tablero») used to exist only for the whole country. This script counts the same details
(cases per month, day of the week, gender, age, zone, site, weapon, kind of good, vehicle and
legal description) for every department, for the whole department, each category and each
crime. Each department goes in its own file, so the dashboard only downloads the department the
person chooses.

It also reads the DANE projections by area (the same workbooks as generar_perfiles.py) to
compare the urban and rural share of the cases with the urban and rural share of the people:
"Cabecera Municipal" is urban; "Centros Poblados y Rural Disperso" is rural.

Writes:
    assets/data/modalidad/<departamento>.js   one file per department
    assets/data/poblacion_zona.js            urban and rural population by department and year
"""

from __future__ import annotations

import csv
import json
import re
import shutil
from collections import Counter, defaultdict

from generar_catalogo import ROOT, SOURCE, month_value, number, slug, year_value
from generar_perfiles import (DATA, DAYS, DEPARTMENT_BOOK, DEPARTMENT_NAMES, MISSING, OTHERS, SIEDCO_REGION_IDS,
                              department_key, label, normalize, population_rows, write_js)

OUTPUT = DATA / "modalidad"
DIMENSIONS = {
    "zona": "zona",
    "dia": "dia",
    "genero": "genero",
    "edad": "edad",
    "sitio": "clase_sitio",
    "arma": "armas_medios",
    "vehiculo": "vehiculo",
    "bien": "clase_bien",
    "modalidad": "descripcion_conducta",
}
# a scope keeps its most frequent values; the rest are added up as «Otros», so totals stay exact
TOP_VALUES = 12


def file_name(key: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", key).strip("-")


def compact(values: dict[str, Counter], name: str, years: list[int]) -> dict | None:
    merged = defaultdict(Counter)
    for value, counts in values.items():
        text = label(name, value)
        merged[OTHERS if text.lower() in ("otro", "otros") else text].update(counts)
    if not merged:
        return None
    ranked = sorted(merged, key=lambda value: (value == OTHERS, -sum(merged[value].values()), value))
    if name == "dia":
        # the days keep the order of the week
        order = [label(name, day) for day in DAYS]
        ranked = sorted(merged, key=lambda value: order.index(value) if value in order else len(order))
    elif len(ranked) > TOP_VALUES + 1:
        rest = Counter()
        for value in ranked[TOP_VALUES:]:
            rest.update(merged[value])
        kept = [value for value in ranked[:TOP_VALUES] if value != OTHERS]
        merged[OTHERS] = rest + (merged[OTHERS] if OTHERS in ranked[:TOP_VALUES] else Counter())
        ranked = kept + [OTHERS]
    return {"labels": ranked, "values": [[round(merged[value][year]) for year in years] for value in ranked]}


def population_by_area(years: list[int]) -> dict:
    areas = {"Cabecera Municipal": "urbana", "Centros Poblados y Rural Disperso": "rural"}
    result = defaultdict(lambda: {"urbana": Counter(), "rural": Counter()})
    for row in population_rows(DEPARTMENT_BOOK):
        area = areas.get(next(value for name, value in row.items() if "REA" in name))
        year = next(value for name, value in row.items() if name.startswith("A") and "REA" not in name)
        code = str(row["DP"] or "").zfill(2)
        if not area or year not in years or code not in DEPARTMENT_NAMES:
            continue
        total = int(next(value for name, value in row.items() if name.upper() == "TOTAL"))
        result[department_key(DEPARTMENT_NAMES[code])][area][year] += total
        result[""][area][year] += total
    return {key: {area: [counts[year] for year in years] for area, counts in item.items()}
            for key, item in result.items()}


def main() -> None:
    text = (DATA / "catalogo.js").read_text(encoding="utf-8")
    catalog = json.loads(text[text.index("{"):].rstrip().rstrip(";"))
    category_of = {crime["id"]: category["id"] for category in catalog["categories"] for crime in category["crimes"]}

    # department -> scope ("" , category or crime) -> dimension -> value -> year -> cases
    counts = defaultdict(lambda: defaultdict(lambda: {name: defaultdict(Counter) for name in DIMENSIONS}))
    # department -> scope -> (year, month) -> cases
    monthly = defaultdict(lambda: defaultdict(Counter))
    months_by_year = defaultdict(set)
    with SOURCE.open("r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        columns = {normalize(header): header for header in reader.fieldnames}
        year_column, month_column = columns["ano"], columns["mes"]
        for row in reader:
            year = year_value(row[year_column])
            if year is None:
                continue
            month = month_value(row[month_column])
            if month is not None:
                months_by_year[year].add(month)
            cases = number(row["casos"]) or 0
            if not cases:
                continue
            department = row["departamento"].strip()
            code = row["codigo_dane"].strip()
            # same rule as the catalog: recover an unreported department from the DANE code
            if (SIEDCO_REGION_IDS.get(normalize(row["region"])) == "sin-region"
                    and normalize(department) in ("", "no reportado")
                    and re.fullmatch(r"\d{5}", code) and code[:2] in DEPARTMENT_NAMES):
                department = DEPARTMENT_NAMES[code[:2]]
            key = department_key(department)
            if normalize(department) in MISSING:
                continue
            crime_id = f"{slug(row['tematica'])}-{slug(row['delito'])}"
            scopes = counts[key]
            if month is not None:
                for scope in ("", category_of.get(crime_id, ""), crime_id):
                    monthly[key][scope][(year, month)] += cases
            for name, column in DIMENSIONS.items():
                value = row[column].strip().upper()
                if normalize(value) in MISSING:
                    continue
                for scope in ("", category_of.get(crime_id, ""), crime_id):
                    scopes[scope][name][value][year] += cases

    years = sorted(months_by_year)
    known = {department_key(name) for name in DEPARTMENT_NAMES.values()}
    shutil.rmtree(OUTPUT, ignore_errors=True)
    OUTPUT.mkdir(parents=True)
    size = 0
    for key, scopes in sorted(counts.items()):
        if key not in known:
            print(f"  se omite el departamento sin código DANE: {key}")
            continue
        content = {"years": years, "scopes": {}, "months": {}}
        for scope, dimensions in scopes.items():
            kept = {name: data for name, values in dimensions.items() if (data := compact(values, name, years))}
            if kept:
                content["scopes"][scope] = kept
        # cases of each month: one list of 12 per year
        for scope, months in monthly[key].items():
            content["months"][scope] = [[round(months[(year, month)]) for month in range(1, 13)] for year in years]
        target = OUTPUT / f"{file_name(key)}.js"
        target.write_text(
            "window.INDECOL_MODALIDAD_DEPTO=window.INDECOL_MODALIDAD_DEPTO||{};"
            f"window.INDECOL_MODALIDAD_DEPTO[{json.dumps(key, ensure_ascii=False)}]="
            + json.dumps(content, ensure_ascii=False, separators=(",", ":")) + ";\n",
            encoding="utf-8")
        size += target.stat().st_size

    write_js(DATA / "poblacion_zona.js", "window.INDECOL_POBLACION_ZONA=", {
        "source": "DANE · Proyecciones de población por área 2018–2050",
        "years": years,
        "areas": population_by_area(years),
    })
    print(f"Modalidad por departamento: {len(list(OUTPUT.glob('*.js')))} archivos, {size // 1024} KB")


if __name__ == "__main__":
    main()
