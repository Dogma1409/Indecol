#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Genera el catalogo de conocimiento OKF v0.3 firmado (Signed OKF v1) del
proyecto Indecol, leyendo DataBase/Delitos_final.csv en solo lectura.

    python scripts/generar_catalogo_okf.py            # genera + firma
    python scripts/generar_catalogo_okf.py --verify   # verifica el bundle
    python scripts/generar_catalogo_okf.py --keygen   # crea el par de llaves

Salida: chat/catalogo-okf/

REGLA DE METRICAS (no negociable):
    - `casos`            -> conteo de casos (unidad: registros)
    - `cantidad_incautada` -> peso incautado (unidad: gramos)
    - `cantidad`         -> NUNCA se suma. Mezcla gramos, casos, personas,
                            victimas, vehiculos y armas segun la columna
                            `unidad`. Prohibido como metrica.

El bundle se firma con Ed25519. La llave privada vive en
chat/keys/indecol_okf_ed25519.key y NUNCA se sube (esta en .gitignore).
"""

from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "DataBase" / "Delitos_final.csv"
BUNDLE = ROOT / "chat" / "catalogo-okf"
KEY_DIR = ROOT / "chat" / "keys"
PRIVATE_KEY = KEY_DIR / "indecol_okf_ed25519.key"
PUBLIC_KEY = KEY_DIR / "indecol_okf_ed25519.pub"
MANIFEST = BUNDLE / "okf.manifest.json"

OKF_VERSION = "0.3"
ISSUER = "indecol.local"

# ------------------------------------------------------------------ #
# Sinonimos: de como dice la gente a como lo llama la base.
# El chatbot los usa para ubicar el delito correcto.
# ------------------------------------------------------------------ #
SYNONYMS: dict[str, list[str]] = {
    "hurtos": [
        "robo", "robos", "hurto", "hurtos", "robo de personas", "hurto de personas",
        "atraco", "atracos", "asalto a personas",
    ],
    "hurto-a-personas": [
        "robo a personas", "robos a personas", "hurto de personas", "robo de gente",
        "atraco", "asalto a personas", "quitar cosas a la gente",
    ],
    "hurto-a-comercio": [
        "robo en tienda", "robos en tiendas", "hurto en tienda", "robo en comercio",
        "hurto en comercios", "robo de negocio",
    ],
    "hurto-a-automotores": [
        "robo de carro", "robo de carros", "robo de auto", "robo de vehiculo",
        "robo de vehiculos", "hurto de carro", "robos de vehiculos",
    ],
    "hurto-a-motocicletas": [
        "robo de moto", "robo de motos", "robo de motocicleta", "hurto de moto",
    ],
    "hurto-a-entidades-financieras": [
        "robo a bancos", "asalto a banco", "robo en banco", "asalto a entidad financiera",
        "robo en entidad financiera",
    ],
    "hurto-a-residencias": [
        "robo en casa", "robo en casas", "hurto en casa", "robo de vivienda",
    ],
    "abigeato": ["robo de ganado", "robo de animales", "hurto de ganado"],
    "pirateria-terrestre": ["secuestro vehicular", "secuestro de vehiculo", "toma de vehiculo"],
    "homicidios": ["asesinato", "asesinatos", "homicidio", "muerte de personas", "matar a alguien"],
    "homicidios-en-accidentes-de-transito": [
        "muertes en accidentes", "fallecidos en accidentes", "homicidio en accidente",
    ],
    "lesiones-personales": ["agresiones", "golpes", "lesiones", "riñas", "peleas"],
    "lesiones-en-accidentes-de-transito": [
        "heridos en accidentes", "lesiones por accidentes",
    ],
    "violencia-intrafamiliar": [
        "violencia domestica", "maltrato en casa", "violencia en el hogar",
        "maltrato de pareja",
    ],
    "amenazas": ["intimidacion", "amenazar", "amenazas en contra de"],
    "delitos-sexuales": ["violencia sexual", "abuso sexual", "delito sexual"],
    "injuria-y-calumnia": ["insulto", "difamacion", "injuria", "calumnia"],
    "estafa": ["estafas", "engaño", "fraude", "estafa digital"],
    "extorsion": ["cobro indebido", "extorsiones", "pagar por miedo"],
    "secuestro-simple": ["secuestro", "privacion de libertad"],
    "secuestro-extorsivo": ["secuestro con rescate", "cobro de rescate"],
    "trata-personas": ["esclavitud", "explotacion sexual", "trata"],
    "trafico-migrantes": ["migracion irregular", "migrantes", "trafico de personas"],
    "delitos-informaticos": ["ciberdelitos", "delitos digitales", "hackeo", "cibercrime"],
    "derechos-de-autor": ["propiedad intelectual", "pirateria digital", "derechos de autor"],
    "contra-administracion-publica": ["corrupcion", "funcionarios corruptos", "contratacion a dedo"],
    "violencia-a-servidor-publico": ["agresion a policia", "servidor publico", "policia"],
    "capturas": ["captura", "capturas de personas", "detenidos", "arrestos"],
    "incautacion-de-estupefacientes": [
        "droga", "drogas", "estupefacientes", "narcoticos", "cocaina",
        "heroina", "marihuana", "sustancias psicoactivas",
    ],
    "incautacion-armas-de-fuego": ["armas de fuego", "armas", "pistolas", "fuciles"],
    "delitos-contra-el-medio-ambiente": ["contaminacion", "delitos ambientales", "medio ambiente"],
    "maltrato-animal": ["maltrato a animales", "abuso animal", "crueldad animal"],
    "automotores-recuperados": ["vehiculos recuperados", "autos recuperados"],
    "motocicletas-recuperadas": ["motos recuperadas", "motos recuperados"],
    "terrorismo": ["terrorismo", "actos de terror", "atentados", "atentados contra la poblacion civil"],
}

# ------------------------------------------------------------------ #
# Metrica por delito: elecnica. Un delito usa `casos` salvo que su
# naturaleza sea la incautacion de peso, en cuyo caso la metrica es
# `cantidad_incautada` (gramos).
# ------------------------------------------------------------------ #
INCAUTACION_DELITOS = {"incautacion-de-estupefacientes", "incautacion-armas-de-fuego"}

METRIC_META = {
    "casos": {
        "column": "casos",
        "unidad": "registros",
        "descripcion": "Conteo de casos reportados (registros de la base).",
    },
    "cantidad_incautada": {
        "column": "cantidad_incautada",
        "unidad": "gramos",
        "descripcion": "Peso total incautado, en gramos.",
    },
}

MONTH_ORDER = [
    "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE",
]


# ------------------------------------------------------------------ #
# Utilidades
# ------------------------------------------------------------------ #
def normalize(value: Any) -> str:
    text = unicodedata.normalize("NFKD", str(value or ""))
    return "".join(c for c in text if not unicodedata.combining(c)).casefold().strip()


def slug(value: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", normalize(value))).strip("-")


def display_label(value: str) -> str:
    """'HURTO A PERSONAS' -> 'Hurto a Personas' (mismo criterio que la web)."""
    words = value.strip().split()
    lowered = {"a", "al", "de", "del", "en", "la", "las", "los", "y"}
    return " ".join(
        word.casefold() if index and word.casefold() in lowered else word.capitalize()
        for index, word in enumerate(words)
    )


def number(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return value
    text = str(value).strip().replace(" ", "")
    if not text:
        return None
    try:
        return float(text)
    except ValueError:
        return None


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while True:
            block = handle.read(8 << 20)
            if not block:
                break
            digest.update(block)
    return digest.hexdigest()


def yaml_scalar(value: Any) -> str:
    """Serializa un escalar a YAML de forma segura."""
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        if isinstance(value, float) and value.is_integer():
            return str(int(value))
        return repr(value)
    text = str(value)
    if text == "":
        return '""'
    if re.fullmatch(r"[0-9][0-9,.\s]*", text):
        return f'"{text}"'
    if re.search(r'[:#\[\]{}",\'\n]|^\s|\s$', text):
        return '"' + text.replace("\\", "\\\\").replace('"', '\\"') + '"'
    return text


def yaml_list(values: list[str]) -> str:
    return "[" + ", ".join(yaml_scalar(v) for v in values) + "]"


def frontmatter(fields: list[tuple[str, Any]]) -> str:
    lines = ["---"]
    for key, value in fields:
        if value is None:
            continue
        if isinstance(value, list):
            lines.append(f"{key}: {yaml_list(value)}")
        elif isinstance(value, dict):
            inner = ", ".join(f"{k}: {yaml_scalar(v)}" for k, v in value.items())
            lines.append(f"{key}: {{ {inner} }}")
        else:
            lines.append(f"{key}: {yaml_scalar(value)}")
    lines.append("---")
    return "\n".join(lines)


def fmt(value: float) -> str:
    """Formato de numero para el cuerpo del markdown."""
    if value == int(value):
        return f"{int(value):,}".replace(",", ".")
    return f"{value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


# ------------------------------------------------------------------ #
# Lectura de la base (solo lectura)
# ------------------------------------------------------------------ #
def read_source() -> dict[str, Any]:
    """Recorre Delitos_final.csv una vez y agrega todo lo que el catalogo necesita."""
    if not SOURCE.is_file():
        raise FileNotFoundError(f"No se encontro la base: {SOURCE}")

    categories: dict[str, dict[str, Any]] = {}
    crimes: dict[str, dict[str, Any]] = {}
    total_rows = 0
    sum_casos = 0.0
    sum_gi = 0.0
    years: set[int] = set()
    months_by_year: dict[int, set[int]] = defaultdict(set)
    months_seen: set[str] = set()

    with SOURCE.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError(f"{SOURCE.name}: sin encabezados")
        columns = {
            normalize(h): h for h in reader.fieldnames if h is not None
        }
        required = ("tematica", "delito", "ano", "mes", "municipio", "casos",
                    "cantidad_incautada", "region")
        missing = [c for c in required if c not in columns]
        if missing:
            raise ValueError(
                f"{SOURCE.name}: faltan columnas requeridas: {', '.join(missing)}"
            )

        for row in reader:
            if not row or not any(v for v in row.values() if v is not None):
                continue
            total_rows += 1

            cat_name = str(row.get(columns["tematica"]) or "").strip()
            crime_name = str(row.get(columns["delito"]) or "").strip()
            if not cat_name or not crime_name:
                continue

            year_raw = str(row.get(columns["ano"]) or "").strip()
            month_raw = str(row.get(columns["mes"]) or "").strip().upper()
            casos = number(row.get(columns["casos"])) or 0.0
            gi = number(row.get(columns["cantidad_incautada"])) or 0.0

            sum_casos += casos
            sum_gi += gi

            year = int(year_raw) if year_raw.isdigit() else None
            if year is not None:
                years.add(year)
                months_seen.add(month_raw)
                if month_raw in MONTH_ORDER:
                    months_by_year[year].add(MONTH_ORDER.index(month_raw) + 1)

            cat = categories.setdefault(cat_name, {
                "name": cat_name, "rows": 0, "casos": 0.0, "gi": 0.0,
                "years": set(), "months": set(), "crimes": {}, "municipalities": set(),
            })
            cat["rows"] += 1
            cat["casos"] += casos
            cat["gi"] += gi
            if year is not None:
                cat["years"].add(year)
            cat["municipalities"].add(str(row.get(columns["municipio"]) or "").strip())

            crime = cat["crimes"].setdefault(crime_name, {
                "name": crime_name, "rows": 0, "casos": 0.0, "gi": 0.0,
                "years": set(), "months": set(), "municipalities": set(),
            })
            crime["rows"] += 1
            crime["casos"] += casos
            crime["gi"] += gi
            if year is not None:
                crime["years"].add(year)
            crime["municipalities"].add(str(row.get(columns["municipio"]) or "").strip())

    # crimes index plano por slug
    for cat_name, cat in categories.items():
        for crime_name, crime in cat["crimes"].items():
            crime["category"] = cat_name
            crimes[slug(crime_name)] = crime

    return {
        "categories": categories,
        "crimes": crimes,
        "total_rows": total_rows,
        "sum_casos": sum_casos,
        "sum_gi": sum_gi,
        "years": sorted(years),
        "months_by_year": {k: sorted(v) for k, v in months_by_year.items()},
        "months_seen": sorted(m for m in months_seen if m),
        "source_sha256": sha256_file(SOURCE),
        "source_size": SOURCE.stat().st_size,
        "source_mtime": datetime.fromtimestamp(SOURCE.stat().st_mtime)
                                .astimezone().isoformat(timespec="minutes"),
    }


# ------------------------------------------------------------------ #
# Escritura de conceptos
# ------------------------------------------------------------------ #
def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def build_bundle(data: dict[str, Any]) -> None:
    generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    source_rel = "/DataBase/Delitos_final.csv"

    # ---------------- indice de la raiz ---------------- #
    cat_lines = []
    for cat_name in sorted(data["categories"], key=normalize):
        cat = data["categories"][cat_name]
        cat_lines.append(
            f"* [{cat_name}](tematicas/{slug(cat_name)}.md) - "
            f"{fmt(cat['rows'])} registros, {len(cat['crimes'])} delitos, "
            f"{fmt(cat['casos'])} casos."
        )

    index_body = "\n".join([
        "# Catalogos tematicos",
        "",
        f"Delitos de {len(data['categories'])} tematicas con {fmt(data['total_rows'])} registros,",
        f"de {data['years'][0]} a {data['years'][-1]}. Usa este catalogo para ubicar la tematica",
        "y el delito de una pregunta; para el detalle usa SQL contra la base.",
        "",
        "# Tematicas",
        "",
        *cat_lines,
        "",
        "# Fuente",
        "",
        "* [Base SIEDCO (Delitos_final.csv)](fuente/hecho.md) - Columnas validas, reglas de suma y hash del archivo.",
        "",
        "# Computaciones atestiguadas",
        "",
        "* [Total nacional de casos](computaciones/total-casos.md) - Suma de `casos` sobre toda la base.",
        "* [Total nacional de gramos incautados](computaciones/total-cantidad-incautada.md) - Suma de `cantidad_incautada`.",
        "",
    ])
    index_text = frontmatter([
        ("okf_version", OKF_VERSION),
        ("title", "Indecol - catalogos delictivos de Colombia"),
        ("description", "Tematicas, delitos y metricas de los datos SIEDCO 2020-2026. "
                        "Use it for questions about Colombian crime categories, totals and trends."),
    ]) + "\n" + index_body
    write(BUNDLE / "index.md", index_text)

    # ---------------- tematicas ---------------- #
    for cat_name in sorted(data["categories"], key=normalize):
        cat = data["categories"][cat_name]
        slug_cat = slug(cat_name)
        years = sorted(cat["years"])
        crime_lines = []
        for crime_name in sorted(cat["crimes"], key=normalize):
            crime = cat["crimes"][crime_name]
            crime_slug = slug(crime_name)
            crime_lines.append(
                f"* [{crime_name}](../delitos/{crime_slug}.md) - "
                f"{fmt(crime['rows'])} registros, {fmt(crime['casos'])} casos."
            )
        body = "\n".join([
            f"# {cat_name}",
            "",
            f"Categoria delictiva con {fmt(cat['rows'])} registros y "
            f"{fmt(cat['casos'])} casos reportados entre {years[0]} y {years[-1]}.",
            "",
            "# Delitos",
            "",
            *crime_lines,
            "",
            "# Metricas",
            "",
            f"- `casos`: {fmt(cat['casos'])} casos (unidad: registros).",
        ])
        if cat["gi"] > 0:
            body += f"\n- `cantidad_incautada`: {fmt(cat['gi'])} gramos incautados."
        body += "\n"
        text = frontmatter([
            ("type", "Tematica"),
            ("title", cat_name),
            ("description", f"Categoria delictiva con {fmt(cat['rows'])} registros entre "
                            f"{years[0]} y {years[-1]}."),
            ("tags", ["indecol", "siedco", "delitos", slug_cat]),
            ("x-indecol-total", int(cat["casos"])),
            ("x-indecol-registros", int(cat["rows"])),
            ("x-indecol-desde", years[0]),
            ("x-indecol-hasta", years[-1]),
            ("x-indecol-delitos", sorted(slug(c) for c in cat["crimes"])),
        ]) + "\n" + body
        write(BUNDLE / "tematicas" / f"{slug_cat}.md", text)

    # ---------------- delitos ---------------- #
    for crime_slug, crime in sorted(data["crimes"].items()):
        cat_name = crime["category"]
        years = sorted(crime["years"])
        metric = "cantidad_incautada" if crime_slug in INCAUTACION_DELITOS else "casos"
        meta = METRIC_META[metric]
        total = crime["gi"] if metric == "cantidad_incautada" else crime["casos"]
        synonyms = SYNONYMS.get(crime_slug, [])
        all_syn = list(dict.fromkeys([normalize(crime["name"])] + synonyms))

        body_lines = [
            f"# {crime['name']}",
            "",
            f"Delito de la tematica **{cat_name}** con {fmt(crime['rows'])} registros "
            f"y {fmt(crime['casos'])} casos entre {years[0]} y {years[-1]}.",
            "",
            "# Metrica",
            "",
            f"- Metrica: `{metric}` ({meta['descripcion']})",
            f"- Unidad: `{meta['unidad']}`",
            f"- Total: {fmt(total)}",
            "",
            "# Cobertura",
            "",
            f"- Anios: {years[0]}-{years[-1]}",
            f"- Municipios con registros: {len(crime['municipalities'])}",
            "",
        ]
        if synonyms:
            body_lines += [
                "# Sinonimos",
                "",
                "Formas en que suele referirse este delito en una pregunta:",
                "",
                *[f"- {s}" for s in synonyms],
                "",
            ]
        text = frontmatter([
            ("type", "Metric"),
            ("title", display_label(crime["name"])),
            ("description", f"{display_label(crime['name'])} ({metric}) en {cat_name}, "
                            f"{fmt(crime['rows'])} registros entre {years[0]} y {years[-1]}."),
            ("tags", ["indecol", "siedco", "delito", crime_slug]),
            ("x-indecol-tematica", cat_name),
            ("x-indecol-tematica-slug", slug(cat_name)),
            ("x-indecol-metrica", metric),
            ("x-indecol-unidad", meta["unidad"]),
            ("x-indecol-total", int(total) if float(total).is_integer() else round(total, 2)),
            ("x-indecol-registros", int(crime["rows"])),
            ("x-indecol-desde", years[0]),
            ("x-indecol-hasta", years[-1]),
            ("x-indecol-sinonimos", all_syn),
        ]) + "\n" + "\n".join(body_lines)
        write(BUNDLE / "delitos" / f"{crime_slug}.md", text)

    # ---------------- fuente ---------------- #
    fuente_body = "\n".join([
        "# Base SIEDCO",
        "",
        f"Archivo `DataBase/Delitos_final.csv` con {fmt(data['total_rows'])} registros "
        f"y {len(data['crimes'])} delitos, de {data['years'][0]} a {data['years'][-1]}.",
        "",
        "# Reglas de suma",
        "",
        "| Columna | Uso | Unidad |",
        "|:---|:---|:---|",
        "| `casos` | **SI** — conteo de casos reportados | registros |",
        "| `cantidad_incautada` | **SI** — peso incautado | gramos |",
        "| `cantidad` | **NO** — nunca sumar | mezclada |",
        "",
        "`cantidad` es una magnitud whose unidad depende de la fila: en el 95,35 % de las",
        "filas vale lo mismo que `casos`, y en el resto vale lo mismo que",
        "`cantidad_incautada`. Sumarla mezcla gramos con conteos de personas, victimas,",
        "vehiculos y armas, y produce un numero sin significado.",
        "",
        "# Columnas validas",
        "",
        "| Columna | Descripcion |",
        "|:---|:---|",
        "| `tematica` | Categoria delictiva superior |",
        "| `delito` | Delito dentro de la tematica |",
        "| `año` | Anio del hecho (2020-2026) |",
        "| `mes` | Mes del hecho, en mayusculas |",
        "| `departamento` | Departamento |",
        "| `codigo_dane` | Codigo DANE del municipio |",
        "| `municipio` | Municipio |",
        "| `edad` | Grupo de edad |",
        "| `genero` | Genero |",
        "| `zona` | Zona urbana o rural |",
        "| `dia` | Dia de la semana |",
        "| `descripcion_conducta` | Descripcion de la conducta |",
        "| `casos` | **Metrica suma**: conteo de casos |",
        "| `cantidad_incautada` | **Metrica suma**: peso incautado |",
        "| `cantidad` | **No sumar** |",
        "| `region` | Region natural |",
        "| `clase_sitio`, `clase_bien`, `unidad`, `armas_medios`, `tipo_bien`, `vehiculo` | Atributos |",
        "",
        "# Integridad",
        "",
        f"- sha256: `{data['source_sha256']}`",
        f"- Bytes: {data['source_size']:,}".replace(",", "."),
        f"- Modificado: {data['source_mtime']}",
        "",
        "Este archivo NUNCA se sube al repositorio: vive en `.gitignore`.",
        "",
    ])
    fuente_text = frontmatter([
        ("type", "Dataset"),
        ("title", "Base SIEDCO (Delitos_final.csv)"),
        ("description", "Base de solo lectura con los hechos delictivos de Colombia 2020-2026."),
        ("tags", ["indecol", "siedco", "fuente"]),
        ("x-indecol-sha256", data["source_sha256"]),
        ("x-indecol-bytes", data["source_size"]),
        ("x-indecol-registros", int(data["total_rows"])),
        ("x-indecol-desde", data["years"][0]),
        ("x-indecol-hasta", data["years"][-1]),
        ("sources", [{"id": "siedco", "resource": source_rel,
                      "title": "Delitos_final.csv (copia local, no versionada)"}]),
    ]) + "\n" + fuente_body
    write(BUNDLE / "fuente" / "hecho.md", fuente_text)

    # ---------------- computaciones atestiguadas ---------------- #
    _write_computation(
        BUNDLE / "computaciones" / "total-casos.md",
        title="Total nacional de casos",
        description="Suma de la columna `casos` sobre toda la base SIEDCO.",
        metric="casos",
        unidad="registros",
        total=data["sum_casos"],
        generated_at=generated_at,
        sql=(
            "SELECT SUM(CAST(casos AS DOUBLE)) AS total\n"
            "FROM read_csv_auto('DataBase/Delitos_final.csv', header=true, all_varchar=true)\n"
            "WHERE TRUE"
        ),
    )
    _write_computation(
        BUNDLE / "computaciones" / "total-cantidad-incautada.md",
        title="Total nacional de gramos incautados",
        description="Suma de la columna `cantidad_incautada` sobre toda la base SIEDCO.",
        metric="cantidad_incautada",
        unidad="gramos",
        total=data["sum_gi"],
        generated_at=generated_at,
        sql=(
            "SELECT SUM(CAST(cantidad_incautada AS DOUBLE)) AS total\n"
            "FROM read_csv_auto('DataBase/Delitos_final.csv', header=true, all_varchar=true)\n"
            "WHERE TRUE"
        ),
    )


def _write_computation(path: Path, *, title: str, description: str, metric: str,
                       unidad: str, total: float, generated_at: str, sql: str) -> None:
    body = "\n".join([
        f"# {title}",
        "",
        description,
        "",
        f"Valor: **{fmt(total)}** {unidad}.",
        "",
        "# Computation",
        "",
        "```sql",
        sql,
        "```",
        "",
        "La consulta se ejecuta con DuckDB en modo solo lectura sobre "
        "`DataBase/Delitos_final.csv`, que nunca se modifica.",
        "",
    ])
    text = frontmatter([
        ("type", "Attested Computation"),
        ("title", title),
        ("description", description),
        ("tags", ["indecol", "siedco", "computacion", metric]),
        ("runtime", "duckdb"),
        ("parameters", []),
        ("executor", {"resource": "/fuente/hecho.md", "receipt": ["sql", "total"]}),
        ("attester", {"resource": "/fuente/hecho.md"}),
        ("generated", {"by": "scripts/generar_catalogo_okf.py", "at": generated_at}),
        ("status", "stable"),
        ("x-indecol-metrica", metric),
        ("x-indecol-unidad", unidad),
        ("x-indecol-total", int(total) if float(total).is_integer() else round(total, 2)),
    ]) + "\n" + body
    write(path, text)


# ------------------------------------------------------------------ #
# Firma (Signed OKF v1)
# ------------------------------------------------------------------ #
def keygen() -> None:
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    from cryptography.hazmat.primitives import serialization

    if PRIVATE_KEY.exists():
        print(f"La llave ya existe: {PRIVATE_KEY.relative_to(ROOT)}")
        print("Borrala a mano si quieres rotarla.")
        return
    KEY_DIR.mkdir(parents=True, exist_ok=True)
    private = Ed25519PrivateKey.generate()
    PRIVATE_KEY.write_bytes(
        private.private_bytes(
            encoding=serialization.Encoding.Raw,
            format=serialization.PrivateFormat.Raw,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    PUBLIC_KEY.write_bytes(
        private.public_key().public_bytes(
            encoding=serialization.Encoding.Raw,
            format=serialization.PublicFormat.Raw,
        )
    )
    try:
        PRIVATE_KEY.chmod(0o600)
    except OSError:
        pass
    print(f"Llave privada: {PRIVATE_KEY.relative_to(ROOT)}  (NO se sube, esta en .gitignore)")
    print(f"Llave publica: {PUBLIC_KEY.relative_to(ROOT)}")


def _bundle_files() -> list[Path]:
    files = [p for p in sorted(BUNDLE.rglob("*")) if p.is_file() and p != MANIFEST]
    return sorted(files, key=lambda p: p.relative_to(BUNDLE).as_posix())


def build_manifest() -> dict[str, Any]:
    files = []
    for path in _bundle_files():
        rel = path.relative_to(BUNDLE).as_posix()
        files.append({"path": rel, "sha256": sha256_file(path)})
    files.sort(key=lambda item: item["path"])
    return {
        "schema": "signed-okf/v1",
        "okf_version": OKF_VERSION,
        "bundle": {
            "title": "Indecol - catalogos delictivos de Colombia",
            "file_count": len(files),
        },
        "files": files,
        "provenance": {
            "issuer": ISSUER,
            "source": "DataBase/Delitos_final.csv (SIEDCO)",
            "method": "sha256 per file; Ed25519 over the canonical manifest",
        },
        "issued_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
    }


def canonical_bytes(manifest: dict[str, Any]) -> bytes:
    """Canonicalizacion 'json-sorted-compact': sin el objeto signature."""
    payload = {k: v for k, v in manifest.items() if k != "signature"}
    return json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")


def sign() -> None:
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    from cryptography.hazmat.primitives import serialization

    if not PRIVATE_KEY.exists():
        raise FileNotFoundError(
            f"No hay llave privada en {PRIVATE_KEY}. Ejecuta --keygen primero."
        )
    private = Ed25519PrivateKey.from_private_bytes(PRIVATE_KEY.read_bytes())
    raw_pub = private.public_key().public_bytes(
        encoding=serialization.Encoding.Raw,
        format=serialization.PublicFormat.Raw,
    )
    key_id = "ed25519-" + hashlib.sha256(raw_pub).hexdigest()[:12]

    # La clave publica se publica como mapa estilo JWKS. Se escribe ANTES de
    # construir el manifiesto, porque todo archivo del bundle debe quedar
    # listado en el (la verificacion falla si hay archivos sin listar).
    jwks = {
        "keys": [{
            "key_id": key_id,
            "alg": "Ed25519",
            "public_key": base64.urlsafe_b64encode(raw_pub).rstrip(b"=").decode("ascii"),
        }]
    }
    write(BUNDLE / "public_keys.json",
          json.dumps(jwks, ensure_ascii=False, indent=2, sort_keys=True) + "\n")

    manifest = build_manifest()
    sig = private.sign(canonical_bytes(manifest))
    manifest["signature"] = {
        "alg": "Ed25519",
        "key_id": key_id,
        "canonicalization": "json-sorted-compact",
        "sig": base64.urlsafe_b64encode(sig).rstrip(b"=").decode("ascii"),
    }
    MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(f"Manifiesto firmado: {MANIFEST.relative_to(ROOT)}")
    print(f"  {manifest['bundle']['file_count']} archivos, key_id={key_id}")


def verify() -> int:
    """Verificacion completa. Devuelve 0 si es VALIDO, 1 si falla."""
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
    from cryptography.exceptions import InvalidSignature

    if not MANIFEST.exists():
        print("FALLA: no existe el manifiesto")
        return 1
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))

    # --- paso 1: hashes de cada archivo ---
    listed = {item["path"]: item["sha256"] for item in manifest.get("files", [])}
    on_disk = {
        p.relative_to(BUNDLE).as_posix(): p
        for p in _bundle_files()
    }
    problems: list[str] = []
    for path, expected in sorted(listed.items()):
        if path not in on_disk:
            problems.append(f"falta el archivo listado: {path}")
            continue
        actual = sha256_file(on_disk[path])
        if actual != expected:
            problems.append(f"archivo alterado: {path}")
    for path in sorted(set(on_disk) - set(listed)):
        problems.append(f"archivo no listado en el manifiesto: {path}")
    if problems:
        print("FALLA (integridad):")
        for problem in problems:
            print(f"  - {problem}")
        return 1

    # --- paso 2: firma Ed25519 ---
    signature = manifest.get("signature")
    if not signature:
        print("FALLA: el manifiesto no lleva firma")
        return 1
    key_id = signature.get("key_id", "")
    jwks_path = BUNDLE / "public_keys.json"
    public_raw = None
    if jwks_path.exists():
        jwks = json.loads(jwks_path.read_text(encoding="utf-8"))
        for entry in jwks.get("keys", []):
            if entry.get("key_id") == key_id:
                public_raw = base64.urlsafe_b64decode(
                    entry["public_key"] + "=" * (-len(entry["public_key"]) % 4)
                )
                break
    if public_raw is None:
        print(f"FALLA: no se encontro la clave publica para {key_id}")
        return 1

    try:
        sig = base64.urlsafe_b64decode(
            signature["sig"] + "=" * (-len(signature["sig"]) % 4)
        )
        Ed25519PublicKey.from_public_bytes(public_raw).verify(
            sig, canonical_bytes(manifest)
        )
    except InvalidSignature:
        print("FALLA: la firma no valida (manifiesto alterado o clave distinta)")
        return 1
    except Exception as exc:  # noqa: BLE001
        print(f"FALLA: no se pudo verificar la firma: {exc}")
        return 1

    print(f"VALIDO: {len(listed)} archivos intactos, firma Ed25519 verificada ({key_id})")
    return 0


# ------------------------------------------------------------------ #
def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--keygen", action="store_true", help="crea el par de llaves")
    parser.add_argument("--verify", action="store_true", help="verifica el bundle")
    parser.add_argument("--skip-sign", action="store_true", help="genera sin firmar")
    args = parser.parse_args()

    if args.keygen:
        keygen()
        return
    if args.verify:
        sys.exit(verify())

    print(f"Leyendo {SOURCE.relative_to(ROOT)} ...", flush=True)
    data = read_source()
    print(f"  {fmt(data['total_rows'])} registros, {len(data['categories'])} tematicas, "
          f"{len(data['crimes'])} delitos", flush=True)
    print(f"  casos={fmt(data['sum_casos'])}  gramos={fmt(data['sum_gi'])}", flush=True)

    build_bundle(data)
    print(f"Bundle escrito en {BUNDLE.relative_to(ROOT)}", flush=True)

    if not args.skip_sign:
        sign()
        code = verify()
        if code != 0:
            sys.exit(code)


if __name__ == "__main__":
    main()
