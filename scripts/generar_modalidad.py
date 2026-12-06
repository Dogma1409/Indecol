"""Build the exact "how, where and who" totals for several crimes at once.

Run from the project root after scripts/generar_catalogo.py:
    python scripts/generar_modalidad.py

The per-crime profiles keep only the most frequent values of each crime, so adding
them up falls short for the rest. The dashboard needs the whole country and each
category, counted straight from the source.

Writes:
    assets/data/modalidad.js
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict

from generar_catalogo import ROOT
from generar_perfiles import DATA, OTHERS, label, read_source, write_js

DIMENSIONS = ("zona", "genero", "edad", "sitio", "arma", "bien", "vehiculo", "modalidad")


def main() -> None:
    crimes, _, months_by_year, _ = read_source()
    years = sorted(months_by_year)
    text = (DATA / "catalogo.js").read_text(encoding="utf-8")
    catalog = json.loads(text[text.index("{"):].rstrip().rstrip(";"))
    # "" is the whole country; every other scope is a category
    scopes = {"": list(crimes)}
    for category in catalog["categories"]:
        scopes[category["id"]] = [crime["id"] for crime in category["crimes"] if crime["id"] in crimes]

    content = {}
    for scope, members in scopes.items():
        content[scope] = {}
        for name in DIMENSIONS:
            totals = defaultdict(Counter)
            for crime_id in members:
                for value, counts in crimes[crime_id]["dims"][name].items():
                    text = label(name, value)
                    totals[OTHERS if text.lower() in ("otro", "otros") else text].update(counts)
            ranked = sorted(totals, key=lambda value: (-sum(totals[value].values()), value))
            content[scope][name] = {
                "labels": ranked,
                "values": [[round(totals[value][year]) for year in years] for value in ranked],
            }

    write_js(ROOT / "assets" / "data" / "modalidad.js", "window.INDECOL_MODALIDAD=",
             {"years": years, "scopes": content})
    print(f"Modalidad: {len(content)} conjuntos · {years[0]}–{years[-1]}")


if __name__ == "__main__":
    main()
