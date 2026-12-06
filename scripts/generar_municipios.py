"""Build the municipal outlines used by the «Tu zona» map.

Run from the project root, after generar_catalogo.py:
    python scripts/generar_municipios.py RUTA/MGN_ADM_MPIO_GRAFICO.shp

The shapefile is the DANE Marco Geoestadístico Nacional (MGN), layer of
municipalities, downloaded from geoportal.dane.gov.co (MGN2024_MPIO_POLITICO.zip). A copy of that zip
is kept in DataBase/MGN/ (not pushed to GitHub): unzip it and pass the .shp path.
It writes one file per department, assets/data/municipios/<código>.js, so the
page only downloads the department the person is looking at. The outlines use
the same projection as assets/data/departamentos.js.

Municipalities are joined to the data by DANE code (codigo_dane of the CSV), so
the names do not have to match. Needs pyshp and shapely (pip install pyshp shapely).
"""

from __future__ import annotations

import csv
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import shapefile
import shapely
from shapely.geometry import shape

from generar_catalogo import DEPARTMENT_OUTPUT, ROOT, SOURCE

OUTPUT = ROOT / "assets" / "data" / "municipios"
# tolerance in map units (the whole country is about 640 units wide): about 100 m
TOLERANCE = 0.05


def read_projection() -> dict:
    text = DEPARTMENT_OUTPUT.read_text(encoding="utf-8")
    data = json.loads(text[text.index("{"):text.rindex("}") + 1])
    if "projection" not in data:
        raise SystemExit("departamentos.js no tiene la proyección: ejecuta antes generar_catalogo.py")
    return data["projection"]


def names_by_code() -> dict[str, tuple[str, str]]:
    """DANE code -> (departamento, municipio) as the CSV writes them."""
    seen: dict[str, Counter] = defaultdict(Counter)
    with SOURCE.open("r", encoding="utf-8", newline="") as source:
        header = next(csv.reader([source.readline().lstrip("﻿")]))
        code_at, department_at, municipality_at = (
            header.index(name) for name in ("codigo_dane", "departamento", "municipio"))
        for row in csv.reader(source):
            municipality = row[municipality_at]
            if municipality and municipality != "NO REPORTADO" and len(row[code_at]) == 5:
                seen[row[code_at]][(row[department_at], municipality)] += 1
    return {code: names.most_common(1)[0][0] for code, names in seen.items()}


def fix_text(value: str) -> str:
    # the .cpg says UTF-8, but pyshp does not always decode it: read as latin-1 and repair
    try:
        return value.encode("latin-1").decode("utf-8").strip()
    except (UnicodeEncodeError, UnicodeDecodeError):
        return value.strip()


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    projection = read_projection()
    p = projection

    def project(lon: float, lat: float) -> tuple[float, float]:
        return (p["offsetX"] + (lon - p["minLon"]) * p["lonScale"] * p["scale"],
                p["offsetY"] + (p["maxLat"] - lat) * p["scale"])

    def path_of(geometry) -> str:
        polygons = [geometry] if geometry.geom_type == "Polygon" else list(geometry.geoms)
        parts = []
        for polygon in polygons:
            for ring in [polygon.exterior, *polygon.interiors]:
                points = list(ring.coords)
                if len(points) >= 4:
                    parts.append("M" + "L".join(f"{x:.2f},{y:.2f}" for x, y in points) + "Z")
        return "".join(parts)

    print("Leyendo los nombres del CSV…")
    csv_names = names_by_code()
    reader = shapefile.Reader(sys.argv[1], encoding="latin-1")  # repaired in fix_text
    by_department: dict[str, list] = defaultdict(list)
    for item in reader.iterShapeRecords():
        record = item.record.as_dict()
        code = record["mpio_cdpmp"]
        geometry = shape(item.shape.__geo_interface__)
        # project every point, then simplify in map units
        geometry = shapely.transform(geometry, lambda xy: [project(x, y) for x, y in xy])
        geometry = geometry.simplify(TOLERANCE, preserve_topology=True)
        department, name = csv_names.get(code, ("", ""))
        by_department[record["dpto_ccdgo"]].append({
            "code": code,
            "name": fix_text(record["mpio_cnmbr"]),
            "csvDepartment": department,
            "csvName": name,
            "path": path_of(geometry),
        })

    OUTPUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for department_code, municipalities in sorted(by_department.items()):
        municipalities.sort(key=lambda item: item["code"])
        target = OUTPUT / f"{department_code}.js"
        target.write_text(
            "window.INDECOL_MUNICIPIOS=window.INDECOL_MUNICIPIOS||{};"
            f"window.INDECOL_MUNICIPIOS[\"{department_code}\"]="
            + json.dumps(municipalities, ensure_ascii=False, separators=(",", ":")) + ";\n",
            encoding="utf-8")
        total += target.stat().st_size
    outlines = {item["code"] for group in by_department.values() for item in group}
    without_outline = sorted(set(csv_names) - outlines)
    without_data = sorted(outlines - set(csv_names))
    print(f"{sum(map(len, by_department.values()))} municipios en {len(by_department)} archivos, "
          f"{total / 1e6:.1f} MB")
    print(f"Con datos y sin contorno ({len(without_outline)}): "
          + ", ".join(f"{code} {' / '.join(csv_names[code])}" for code in without_outline))
    print(f"Con contorno y sin datos: {len(without_data)}")


if __name__ == "__main__":
    main()
