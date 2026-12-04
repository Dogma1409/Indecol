"""Build the age-group totals used by the «Jóvenes» page.

Run from the project root after scripts/generar_catalogo.py:
    python scripts/generar_jovenes.py

SIEDCO groups the age of each record as ADULTOS, JOVENES or MENORES (plus NO
REPORTADO / NO IDENTIFICADO). The Policía does not publish the age range of each
group, so the page shows the groups with the source's own names. For crimes the
age is the victim's; for CAPTURAS it is the age of the person captured, so that
crime is kept apart.

Writes:
    assets/data/jovenes.js
"""

from __future__ import annotations

import csv
import json
from collections import Counter, defaultdict

from generar_catalogo import OUTPUT as CATALOG, ROOT, SOURCE, month_value, number, slug, year_value

TARGET = ROOT / "assets" / "data" / "jovenes.js"
GROUPS = {"ADULTOS": "adultos", "JOVENES": "jovenes", "MENORES": "menores"}
YOUNG = ("jovenes", "menores")


def main() -> None:
    text = CATALOG.read_text(encoding="utf-8")
    catalog = json.loads(text[text.index("{"):].rstrip().rstrip(";"))
    names = {crime["id"]: crime["name"] for category in catalog["categories"] for crime in category["crimes"]}

    groups = defaultdict(Counter)            # crime -> group -> cases
    by_year = defaultdict(Counter)           # crime|group -> year -> cases
    by_gender = defaultdict(Counter)         # crime|group -> gender -> cases
    months_by_year = defaultdict(set)
    with SOURCE.open("r", encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            year, month = year_value(row["año"]), month_value(row["mes"])
            if year is None:
                continue
            months_by_year[year].add(month)
            crime = f"{slug(row['tematica'])}-{slug(row['delito'])}"
            cases = int(round(number(row["casos"]) or 0))
            group = GROUPS.get(row["edad"].strip().upper(), "sinDato")
            groups[crime][group] += cases
            if group in YOUNG:
                by_year[f"{crime}|{group}"][year] += cases
                gender = row["genero"].strip().upper()
                by_gender[f"{crime}|{group}"][gender if gender in ("MASCULINO", "FEMENINO") else "SIN DATO"] += cases

    crimes = []
    for crime, counts in groups.items():
        if not any(counts[group] for group in GROUPS.values()):
            continue  # the crime does not record age
        crimes.append({
            "id": crime,
            "name": names.get(crime, crime),
            "groups": {group: counts[group] for group in (*GROUPS.values(), "sinDato")},
            "years": {group: dict(sorted(by_year[f"{crime}|{group}"].items())) for group in YOUNG},
            "gender": {group: dict(by_gender[f"{crime}|{group}"]) for group in YOUNG},
        })
    crimes.sort(key=lambda item: -(item["groups"]["jovenes"] + item["groups"]["menores"]))
    years = sorted(months_by_year)
    content = {
        "years": years,
        "partialYears": [year for year in years if len(months_by_year[year]) < 12],
        "crimes": crimes,
    }
    TARGET.write_text("window.INDECOL_JOVENES=" + json.dumps(content, ensure_ascii=False, separators=(",", ":")) + ";\n",
                      encoding="utf-8")
    print(f"{len(crimes)} delitos con edad; {TARGET.stat().st_size / 1e3:.0f} KB")
    for item in crimes[:12]:
        print(f"  {item['name']}: jóvenes {item['groups']['jovenes']:,} · menores {item['groups']['menores']:,}")


if __name__ == "__main__":
    main()
