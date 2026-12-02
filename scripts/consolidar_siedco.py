#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Consolida las sabanas de datos del portal SIEDCO en la base de delitos.

Lee los XLSX de DataBase/crudo/ (uno por tematica y anio), los limpia con
las mismas reglas que uso la base actual y escribe:

    DataBase/Delitos.csv   23 columnas (las 22 de hecho.csv + es_duplicado)
    DataBase/hecho.csv     22 columnas

REGLAS (todas medidas contra la base actual, no inventadas):

1. Limpieza de texto: sin espacios sobrantes, en mayusculas y sin tildes.
   Los valores se resuelven contra los valores unicos de hecho.csv: si el
   valor de la sabana no existe tal cual, se busca su equivalente (por
   ejemplo 'BOGOTA' -> 'BOGOTA D.C', 'lun.' -> 'LUNES', codigo DANE de 8 a 5
   digitos). Lo que no se puede resolver se deja como esta y se reporta.

2. Relleno de NO REPORTADO: las filas con departamento NO REPORTADO se
   asignan a SAN ANDRES / INSULAR si el municipio es 'SAN ANDRES (CT)', y
   al resto a NORTE DE SANTANDER / ANDINA. Esto deja 33 departamentos y
   ninguna region SIN REGION, como se pidio. La base actual todavia tiene
   las 8.860 filas con NO REPORTADO, asi que la diferencia se reporta
   aparte.

3. Columnas que la sabana no trae: se rellenan con el valor constante que
   tiene hoy la base para ese delito (por ejemplo edad y genero =
   'NO REPORTADO' en los hurtos, y vacio en las capturas). No se inventan
   valores.

4. 'Tipo Bien' y 'Clase Bien' van a la columna donde la base los tiene para
   ese delito: tipo_bien, clase_bien o vehiculo.

5. Agregacion: la sabana ya viene agregada (cada fila es un grupo de
   registros y 'Cantidad' es el numero de registros del grupo), asi que no
   se re-agrupa: se conserva una fila por fila de la sabana.
       - delitos que no son incautacion: casos = Cantidad, cantidad =
         Cantidad, cantidad_incautada = 0
       - incautacion (unidad GRAMO): casos = 0, cantidad = Cantidad,
         cantidad_incautada = Cantidad

6. es_duplicado: '1' si el registro ya se vio con las mismas 22 columnas,
   '0' si no. hecho.csv es Delitos.csv sin las filas marcadas.

ABORTA (sin escribir nada) si algun XLSX tiene 1.048.576 filas (limite de
Excel: llegaria truncado) o trae años distintos del pedido.

    python scripts/consolidar_siedco.py --solo-validar
    python scripts/consolidar_siedco.py
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CRUDO = ROOT / "DataBase" / "crudo"
HECHO = ROOT / "DataBase" / "hecho.csv"
DELITOS = ROOT / "DataBase" / "Delitos.csv"
CATALOGO = ROOT / "scripts" / "fuentes_siedco.json"

LIMITE_EXCEL = 1_048_576

COLS_BASE = [
    "tematica", "delito", "año", "mes", "departamento", "codigo_dane", "municipio",
    "edad", "genero", "zona", "dia", "descripcion_conducta", "cantidad", "region",
    "clase_sitio", "clase_bien", "unidad", "armas_medios", "tipo_bien", "vehiculo",
    "casos", "cantidad_incautada",
]
COLS_DELITOS = COLS_BASE + ["es_duplicado"]
# Columnas de dimension: definen un grupo al agregar.
DIMENSIONES = [c for c in COLS_BASE if c not in ("cantidad", "casos", "cantidad_incautada")]

# Columna de la sabana -> columna de la base.
MAPA_SABANA = {
    "Temática": "delito",
    "Año": "año",
    "Mes": "mes",
    "Departamento": "departamento",
    "Código Dane": "codigo_dane",
    "Municipio": "municipio",
    "Zona": "zona",
    "Día": "dia",
    "Descripción Conducta": "descripcion_conducta",
    "Cantidad": "cantidad",
    "Clase de Sitio": "clase_sitio",
    "Clase Bien": "clase_bien",
    "Unidad Medida": "unidad",
    "Armas / Medios": "armas_medios",
    "Tipo Bien": "tipo_bien",
    "Agrupa Edad Persona": "edad",
    "Género": "genero",
}

DIAS = {
    "lun.": "LUNES", "mar.": "MARTES", "mie.": "MIERCOLES", "mié.": "MIERCOLES",
    "jue.": "JUEVES", "vie.": "VIERNES", "sab.": "SABADO", "sáb.": "SABADO",
    "dom.": "DOMINGO",
}
# La base guarda el dia sin tilde.
DIAS_SIN_TILDE = {"MIÉRCOLES": "MIERCOLES", "SÁBADO": "SABADO"}

NO_REPORTADO = "NO REPORTADO"
NO_DEFINIDO = "NO DEFINIDO"

# Equivalencias explicitas (columna, valor de la sabana) -> valor de la base.
EQUIVALENCIAS: dict[tuple[str, str], str] = {
    ("edad", "-"): NO_REPORTADO,
    ("genero", "-"): NO_REPORTADO,
    ("armas_medios", "-"): NO_REPORTADO,
    ("clase_sitio", "-"): NO_REPORTADO,
    ("clase_bien", "-"): NO_REPORTADO,
    ("tipo_bien", "-"): NO_REPORTADO,
    ("vehiculo", "-"): NO_REPORTADO,
    ("descripcion_conducta", "-"): NO_REPORTADO,
    ("edad", NO_DEFINIDO): NO_REPORTADO,
    ("genero", NO_DEFINIDO): NO_REPORTADO,
    ("armas_medios", NO_DEFINIDO): NO_REPORTADO,
    ("clase_sitio", NO_DEFINIDO): NO_REPORTADO,
    ("clase_bien", NO_DEFINIDO): NO_REPORTADO,
    ("unidad", NO_DEFINIDO): NO_REPORTADO,
}


def canonico(texto: str) -> str:
    """Forma comparable de un valor, para casar variantes.

    La base tiene valores como 'FRENTE A ALMACEN NO REPORTADO VIA PUBLICA',
    donde al guion del sabana le pusieron 'NO REPORTADO'. Aqui se devuelve el
    valor con el guion puesto, para que los dos se emparejen.
    """
    t = re.sub(r"\s+", " ", sin_tildes(texto).replace("\xa0", " ")).strip().upper()
    t = re.sub(r"\s*\.\s*$", "", t)          # punto final
    t = t.replace(" NO REPORTADO ", " - ")   # el guion que la base cambio
    t = t.replace("NO REPORTADO", "-")
    return re.sub(r"\s+", " ", t).strip()


# Relleno de departamento NO REPORTADO: (municipio exacto) -> (depto, region)
RELLENO_NO_REPORTADO = {
    "SAN ANDRES (CT)": ("SAN ANDRES", "INSULAR"),
}
RELLENO_NO_REPORTADO_POR_DEFECTO = ("NORTE DE SANTANDER", "ANDINA")


def sin_tildes(texto: str) -> str:
    plano = unicodedata.normalize("NFKD", str(texto or ""))
    return "".join(c for c in plano if not unicodedata.combining(c))


def normalizar(texto: str) -> str:
    """Mayusculas, sin tildes, sin espacios sobrantes. Para comparar valores."""
    return re.sub(r"\s+", " ", sin_tildes(texto).replace("\xa0", " ")).strip().upper()


def limpiar(texto: str) -> str:
    """Texto de la base: sin tildes, en mayusculas, con espacios colapsados."""
    return re.sub(r"\s+", " ", sin_tildes(texto).replace("\xa0", " ")).strip().upper()


def numero(valor) -> float:
    if valor is None or valor == "":
        return 0.0
    if isinstance(valor, (int, float)):
        return float(valor)
    try:
        return float(str(valor).replace(",", "").strip())
    except ValueError:
        return 0.0


# --------------------------------------------------------------------------- #
# Referencia: lo que hoy hay en la base
# --------------------------------------------------------------------------- #
class Referencia:
    """Valores unicos, temas y regiones que ya usa la base."""

    def __init__(self) -> None:
        self.columnas: list[str] = []
        self.valores: dict[str, set[str]] = defaultdict(set)
        self.no_vacios: dict[str, set[str]] = defaultdict(set)
        self.por_delito: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
        self.delito_tematica: dict[str, str] = {}
        self.depto_region: dict[str, str] = {}
        self.depto_municipios: dict[str, set[str]] = defaultdict(set)
        # Indices para resolver equivalencias sin recorrer la lista cada vez.
        self.indice_normalizado: dict[str, dict[str, str]] = {}
        self.indice_canonico: dict[str, dict[str, str]] = {}

    @classmethod
    def desde_base(cls, ruta: Path) -> "Referencia":
        ref = cls()
        if not ruta.is_file():
            return ref
        with ruta.open(encoding="utf-8-sig", newline="") as fh:
            lector = csv.DictReader(fh)
            ref.columnas = list(lector.fieldnames or [])
            for fila in lector:
                d = fila.get("delito", "")
                ref.delito_tematica.setdefault(d, fila.get("tematica", ""))
                ref.depto_region.setdefault(fila.get("departamento", ""), fila.get("region", ""))
                ref.depto_municipios[fila.get("departamento", "")].add(fila.get("municipio", ""))
                for c, v in fila.items():
                    ref.valores[c].add(v)
                    if v != "":
                        ref.no_vacios[c].add(v)
                    ref.por_delito[d][c].add(v)
        ref.preparar_indices()
        return ref

    def preparar_indices(self) -> None:
        """Indices de equivalencia: normalizado y canonico, por columna."""
        for c, vals in self.valores.items():
            if not vals:
                continue
            self.indice_normalizado[c] = {}
            self.indice_canonico[c] = {}
            for v in vals:
                self.indice_normalizado[c].setdefault(normalizar(v), v)
                # Los valores con 'NO REPORTADO' metido en medio del texto
                # estan corruptos en la base (alguien cambio el guion por
                # 'NO REPORTADO': 'LAVANO REPORTADOAUTOS'). No sirven para
                # emparejar: si se usaran, el valor bueno del portal se
                # convertiria en el valor roto de la base.
                if v != NO_REPORTADO and NO_REPORTADO in v:
                    continue
                self.indice_canonico[c].setdefault(canonico(v), v)

    def constante(self, delito: str, columna: str) -> str | None:
        """Valor unico de la columna para ese delito, si es constante."""
        vals = self.por_delito.get(delito, {}).get(columna)
        if not vals or len(vals) != 1:
            return None
        return next(iter(vals))

    def destino_de(self, delito: str, columna: str, alternativa: str | None = None) -> str | None:
        """En que columna guarda la base el valor, para ese delito."""
        if self.no_vacios_por_delito(delito, columna):
            return columna
        if alternativa and self.no_vacios_por_delito(delito, alternativa):
            return alternativa
        return None

    def no_vacios_por_delito(self, delito: str, columna: str) -> bool:
        vals = self.por_delito.get(delito, {}).get(columna)
        return bool(vals) and any(v != "" for v in vals)


# --------------------------------------------------------------------------- #
# Lectura de las sabanas
# --------------------------------------------------------------------------- #
def descubrir_archivos(crudo: Path) -> list[tuple[Path, str, str]]:
    """(archivo, tematica cruda, anio) para cada XLSX bajo DataBase/crudo."""
    encontrados: list[tuple[Path, str, str]] = []
    if not crudo.is_dir():
        return encontrados
    for ruta in sorted(crudo.rglob("*.xlsx")):
        if ruta.name.startswith("_"):
            continue
        m = re.match(r"^(?P<tem>.+?)[ _](?P<anio>\d{4})$", ruta.stem)
        if m:
            encontrados.append((ruta, m.group("tem"), m.group("anio")))
        elif re.fullmatch(r"\d{4}", ruta.stem):
            encontrados.append((ruta, ruta.parent.name, ruta.stem))
    return encontrados


GENERICAS = {"delito", "delitos", "contra", "transito", "accidente", "accidentes",
             "de", "la", "el", "a", "en", "y"}


def _tokens(texto: str) -> set[str]:
    """Palabras de un texto, sin tildes ni palabras genericas.

    El guion bajo tambien separa: los archivos se llaman
    'Hurto_motocicletas_2025.xlsx'.
    """
    base = normalizar(texto).replace("_", " ")
    return {p for p in re.split(r"[^A-Z0-9]+", base) if p and p not in GENERICAS}


def nombre_delito(etiqueta: str, catalogo: dict) -> str:
    """Traduce la etiqueta (o el nombre del archivo) al delito de la base.

    El archivo se llama 'Hurto_motocicletas_2025.xlsx' pero el delito es
    'HURTO A MOTOCICLETAS' y la etiqueta del portal es 'Hurto motocicletas'.
    Se comparan por palabras, no por texto exacto.
    """
    objetivo = _tokens(etiqueta)
    if not objetivo:
        return limpiar(etiqueta)
    candidatos = []
    for t in catalogo.get("tematicas", []):
        etiqueta_t = t.get("etiqueta", "")
        delito_t = t.get("delito") or etiqueta_t
        if not delito_t:
            continue
        if normalizar(delito_t) == normalizar(etiqueta):
            return limpiar(delito_t)
        if normalizar(etiqueta_t) == normalizar(etiqueta):
            return limpiar(delito_t)
        candidatos.append((etiqueta_t, delito_t))
    # Coincidencia por palabras: primero la etiqueta, luego el delito.
    for etiqueta_t, delito_t in candidatos:
        if _tokens(etiqueta_t) == objetivo:
            return limpiar(delito_t)
    for etiqueta_t, delito_t in candidatos:
        if _tokens(delito_t) == objetivo:
            return limpiar(delito_t)
    for etiqueta_t, delito_t in candidatos:
        if objetivo and objetivo <= _tokens(delito_t):
            return limpiar(delito_t)
    for etiqueta_t, delito_t in candidatos:
        if objetivo and objetivo <= _tokens(etiqueta_t):
            return limpiar(delito_t)
    return limpiar(etiqueta)


def leer_sabana(ruta: Path) -> tuple[list[str], list[list]]:
    """Lee la hoja del XLSX y devuelve (encabezados, filas)."""
    import openpyxl

    wb = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
    try:
        ws = wb[wb.sheetnames[0]]
        iter_filas = ws.iter_rows(values_only=True)
        encabezado = None
        for fila in iter_filas:
            no_nulos = [v for v in fila if v is not None]
            if len(no_nulos) >= 4:
                encabezado = [str(v).strip() if v is not None else "" for v in fila]
                break
        if encabezado is None:
            raise ValueError(f"{ruta.name}: no se encontro la fila de encabezados")
        filas = []
        for fila in iter_filas:
            if all(v is None for v in fila):
                continue
            filas.append(list(fila))
        return encabezado, filas
    finally:
        wb.close()


# --------------------------------------------------------------------------- #
# Limpieza
# --------------------------------------------------------------------------- #
class Limpiador:
    """Aplica las reglas de limpieza y resuelve equivalencias contra la base."""

    def __init__(self, ref: Referencia) -> None:
        self.ref = ref
        self.sin_resolver: Counter = Counter()
        self._cache: dict[tuple[str, str], str] = {}

    def resolver(self, columna: str, valor: str) -> str:
        """Equivale un valor de la sabana al valor de la base."""
        if valor is None:
            return ""
        texto = str(valor).strip()
        if texto == "":
            return ""
        limpio = limpiar(texto)
        if limpio == "":
            return ""
        clave = (columna, limpio)
        if clave in self._cache:
            return self._cache[clave]
        destino = self._cache[clave] = self._resolver(columna, limpio)
        if destino != limpio:
            self.sin_resolver[(columna, limpio, destino)] += 1
        return destino

    def _resolver(self, columna: str, limpio: str) -> str:
        base = self.ref.valores.get(columna, set())
        if not base:
            return limpio
        if limpio in base:
            return limpio
        # Equivalencias explicitas.
        destino = EQUIVALENCIAS.get((columna, limpio))
        if destino is not None:
            return destino
        # Prefijo: 'BOGOTA' -> 'BOGOTA D.C'
        candidatos = [v for v in base if v.startswith(limpio + " ")]
        if len(candidatos) == 1:
            return candidatos[0]
        # Sin acentos: 'ATLANTICO' vs 'ATLÁNTICO'
        destino = self.ref.indice_normalizado.get(columna, {}).get(normalizar(limpio))
        if destino is not None:
            return destino
        # Forma canonica: la base tiene valores como
        # 'FRENTE A ALMACEN NO REPORTADO VIA PUBLICA' (le cambiaron el guion
        # por 'NO REPORTADO') y el sabana trae el valor bien.
        destino = self.ref.indice_canonico.get(columna, {}).get(canonico(limpio))
        if destino is not None:
            return destino
        return limpio

    def dia(self, valor: str) -> str:
        texto = str(valor or "").strip().lower()
        if texto in DIAS:
            return DIAS[texto]
        limpio = limpiar(texto)
        return DIAS_SIN_TILDE.get(limpio, limpio)

    def dane(self, valor) -> str:
        """El codigo de la sabana trae 8 digitos; la base guarda 5."""
        digitos = re.sub(r"\D", "", str(valor or ""))
        if not digitos:
            return ""
        return digitos[:5].zfill(5)

    def departamento(self, valor: str) -> str:
        return self.resolver("departamento", valor)

    def municipio(self, valor: str) -> str:
        return self.resolver("municipio", valor)


# --------------------------------------------------------------------------- #
# Consolidacion
# --------------------------------------------------------------------------- #
class Consolidado:
    """La sabana ya viene agregada: cada fila es un grupo de registros.

    La base actual no re-agrupa: conserva una fila por fila de la sabana y
    pone en 'casos' la 'Cantidad' que trae esa fila (que es el numero de
    registros del grupo). Solo se marcan los duplicados.
    """

    def __init__(self) -> None:
        self.registros: list[dict] = []

    def agregar(self, fila: dict) -> None:
        self.registros.append(fila)

    def salida(self) -> list[dict]:
        salida = []
        for f in self.registros:
            f = dict(f)
            unidad = f.get("unidad", "")
            # El portal manda los gramos con error de coma flotante
            # (54.09999999999999). La base los trae limpios.
            cantidad = round(f["_cantidad"], 6)
            if unidad == "GRAMO":
                # Incautacion: los gramos van en cantidad_incautada y casos
                # queda en 0, como en la base actual.
                f["casos"] = 0.0
                f["cantidad"] = cantidad
                f["cantidad_incautada"] = cantidad
            else:
                f["casos"] = cantidad
                f["cantidad"] = cantidad
                f["cantidad_incautada"] = 0.0
            salida.append(f)
        return salida


def consolidar_archivo(ruta: Path, tematica_cruda: str, anio: str,
                       ref: Referencia, lim: Limpiador, catalogo: dict,
                       informe: dict) -> Consolidado:
    """Limpia y agrega una sabana."""
    encabezados, filas = leer_sabana(ruta)
    if len(filas) >= LIMITE_EXCEL:
        raise SystemExit(
            f"ABORTA: {ruta.name} tiene {len(filas):,} filas, que es el limite de Excel "
            f"({LIMITE_EXCEL:,}). El archivo llega truncado; no se usa."
        )
    idx = {c: i for i, c in enumerate(encabezados) if c}
    anios_leidos = {str(f[idx["Año"]]) for f in filas if "Año" in idx and idx["Año"] < len(f)}
    if anios_leidos and anios_leidos != {str(anio)}:
        raise SystemExit(
            f"ABORTA: {ruta.name} trae los años {sorted(anios_leidos)} y se pidio {anio}. "
            f"No se usa."
        )

    delito = nombre_delito(tematica_cruda, catalogo)
    tematica = ref.delito_tematica.get(delito)
    if tematica is None:
        raise SystemExit(
            f"ABORTA: no se sabe la tematica de '{delito}'; la base no lo tiene. "
            f"Revisa scripts/fuentes_siedco.json."
        )

    # Donde va 'Tipo Bien' y 'Clase Bien' para este delito.
    destino_tipo = ref.destino_de(delito, "tipo_bien")
    destino_clase = ref.destino_de(delito, "clase_bien", "vehiculo")

    cons = Consolidado()
    usados = Counter()
    for f in filas:
        def valor(col_sabana: str):
            i = idx.get(col_sabana)
            if i is None or i >= len(f):
                return None
            return f[i]

        fila = {c: "" for c in DIMENSIONES}
        fila["tematica"] = tematica
        fila["delito"] = delito
        fila["año"] = str(anio)
        fila["mes"] = limpiar(valor("Mes") or "")
        fila["departamento"] = lim.departamento(valor("Departamento") or "")
        fila["codigo_dane"] = lim.dane(valor("Código Dane"))
        fila["municipio"] = lim.municipio(valor("Municipio") or "")
        fila["zona"] = limpiar(valor("Zona") or "")
        fila["dia"] = lim.dia(valor("Día") or "")

        # Columnas que puede traer la sabana.
        for col_sabana, columna in MAPA_SABANA.items():
            if columna in ("delito", "año", "mes", "departamento", "codigo_dane",
                           "municipio", "zona", "dia"):
                continue
            v = valor(col_sabana)
            if v is None:
                continue
            if col_sabana == "Tipo Bien":
                if destino_tipo is None:
                    continue
                fila[destino_tipo] = limpiar(v)
            elif col_sabana == "Clase Bien":
                if destino_clase is None:
                    continue
                fila[destino_clase] = limpiar(v)
            else:
                fila[columna] = lim.resolver(columna, v)
            usados[col_sabana] += 1

        # Columnas que la sabana no trae: constante de la base para ese delito.
        for c in DIMENSIONES:
            if fila.get(c):
                continue
            const = ref.constante(delito, c)
            if const is not None:
                fila[c] = const

        # Relleno de NO REPORTADO.
        if fila["departamento"] == NO_REPORTADO:
            muni = fila["municipio"]
            depto, region = RELLENO_NO_REPORTADO.get(
                muni, RELLENO_NO_REPORTADO_POR_DEFECTO
            )
            fila["departamento"] = depto
            fila["region"] = region
            informe["relleno_no_reportado"] += 1
        else:
            fila["region"] = ref.depto_region.get(fila["departamento"], "SIN REGION")

        fila["_cantidad"] = numero(valor("Cantidad"))
        cons.agregar(fila)

    informe["archivos"].append({
        "archivo": ruta_relativa(ruta),
        "tematica": tematica,
        "delito": delito,
        "anio": anio,
        "filas_crudas": len(filas),
        "filas_consolidadas": len(cons.registros),
        "columnas_usadas": dict(usados),
    })
    return cons


# --------------------------------------------------------------------------- #
# Escritura
# --------------------------------------------------------------------------- #
def marcar_duplicados(registros: list[dict]) -> int:
    """Marca es_duplicado = '1' en las filas repetidas.

    La clave logica son las 22 columnas. La base actual se hizo asi: el
    portal trae algunos registros repetidos y la base deja una sola copia.
    """
    vistos: set[tuple] = set()
    duplicados = 0
    for r in registros:
        clave = tuple(r[c] for c in COLS_BASE)
        r["es_duplicado"] = "1" if clave in vistos else "0"
        if clave in vistos:
            duplicados += 1
        vistos.add(clave)
    return duplicados


def escribir(registros: list[dict], ruta_delitos: Path, ruta_hecho: Path) -> dict:
    """Escribe Delitos.csv (23) y hecho.csv (22, sin duplicados).

    Las filas ya vienen con es_duplicado puesto (marcar_duplicados).
    """
    duplicados = sum(1 for r in registros if r.get("es_duplicado") == "1")

    ruta_delitos.parent.mkdir(parents=True, exist_ok=True)
    with ruta_delitos.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLS_DELITOS)
        w.writeheader()
        for r in registros:
            w.writerow({c: r[c] for c in COLS_DELITOS})
    with ruta_hecho.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=COLS_BASE)
        w.writeheader()
        for r in registros:
            if r["es_duplicado"] == "1":
                continue
            w.writerow({c: r[c] for c in COLS_BASE})
    return {"registros": len(registros), "duplicados": duplicados}


# --------------------------------------------------------------------------- #
# Validacion
# --------------------------------------------------------------------------- #
def validar(registros: list[dict], ref: Referencia) -> list[dict]:
    """Compara contra la base, por delito y anio."""
    nuevo: dict[tuple[str, str], dict] = defaultdict(
        lambda: {"casos": 0.0, "incaut": 0.0, "filas": 0, "cols": defaultdict(Counter),
                 "cs": {}}
    )
    for r in registros:
        if r.get("es_duplicado") == "1":
            continue  # en hecho.csv no estan
        k = (r["delito"], r["año"])
        a = nuevo[k]
        a["casos"] += r["casos"]
        a["incaut"] += r["cantidad_incautada"]
        a["filas"] += 1
        for c in COLS_BASE:
            if c in ("casos", "cantidad", "cantidad_incautada"):
                continue
            a["cols"][c][r[c]] += 1
        a["cs"][tuple(str(r[c]) for c in COLS_BASE if c != "clase_sitio")] = r["clase_sitio"]

    base: dict[tuple[str, str], dict] = defaultdict(
        lambda: {"casos": 0.0, "incaut": 0.0, "filas": 0, "cols": defaultdict(Counter),
                 "cs": {}}
    )
    if HECHO.is_file():
        with HECHO.open(encoding="utf-8-sig", newline="") as fh:
            for fila in csv.DictReader(fh):
                k = (fila["delito"], fila["año"])
                a = base[k]
                a["casos"] += numero(fila["casos"])
                a["incaut"] += numero(fila["cantidad_incautada"])
                a["filas"] += 1
                for c in COLS_BASE:
                    if c in ("casos", "cantidad", "cantidad_incautada"):
                        continue
                    a["cols"][c][fila[c]] += 1
                a["cs"][tuple(fila[c] for c in COLS_BASE if c != "clase_sitio")] = fila["clase_sitio"]

    salida = []
    for k in sorted(nuevo):
        n, b = nuevo[k], base.get(k)
        item = {
            "delito": k[0], "anio": k[1],
            "filas_nuevas": n["filas"], "filas_base": b["filas"] if b else 0,
            "casos_nuevos": n["casos"], "casos_base": b["casos"] if b else 0.0,
            "incaut_nuevos": n["incaut"], "incaut_base": b["incaut"] if b else 0.0,
        }
        item["dif_casos_pct"] = (
            (n["casos"] - b["casos"]) / b["casos"] * 100 if b and b["casos"] else None
        )
        item["dif_incaut_pct"] = (
            (n["incaut"] - b["incaut"]) / b["incaut"] * 100 if b and b["incaut"] else None
        )
        # Valores unicos que difieren.
        difs = []
        relleno = []
        if b:
            for c, cn in n["cols"].items():
                cb = b["cols"].get(c, Counter())
                solo_nuevos = {v for v in cn if v not in cb}
                solo_base = {v for v in cb if v not in cn}
                if not (solo_nuevos or solo_base):
                    continue
                # El relleno de NO REPORTADO explica la diferencia de
                # departamento y region: no es una desviacion.
                if c in ("departamento", "region") and solo_base <= {NO_REPORTADO, "SIN REGION"}:
                    relleno.append({
                        "columna": c,
                        "solo_nuevos": sorted(solo_nuevos)[:8],
                        "base_tenia": sorted(solo_base),
                    })
                    continue
                difs.append({
                    "columna": c,
                    "solo_nuevos": sorted(solo_nuevos)[:8],
                    "solo_base": sorted(solo_base)[:8],
                    "n_valores_nuevos": len(cn),
                    "n_valores_base": len(cb),
                })
        item["columnas_con_valores_distintos"] = difs
        item["relleno_no_reportado"] = relleno
        # Filas en las que el valor de clase_sitio cambia: la base tiene
        # valores rotos (alguien cambio un guion por 'NO REPORTADO') y el
        # portal trae el valor bueno.
        cs_n, cs_b = n["cs"], b["cs"] if b else {}
        corregidas = 0
        ejemplos = []
        for clave, valor in cs_n.items():
            if clave in cs_b and cs_b[clave] != valor:
                corregidas += 1
                if len(ejemplos) < 5:
                    ejemplos.append((cs_b[clave], valor))
        item["clase_sitio_corregidas"] = corregidas
        item["clase_sitio_ejemplos"] = ejemplos
        salida.append(item)
    return salida


def imprimir_validacion(items: list[dict], informe: dict) -> None:
    print("\n" + "=" * 96)
    print("VALIDACION contra DataBase/hecho.csv (por delito y anio)")
    print("=" * 96)
    for it in items:
        print(f"\n{it['delito']}  {it['anio']}")
        print(f"   filas      nueva={it['filas_nuevas']:>8,}   base={it['filas_base']:>8,}")
        dc = it["dif_casos_pct"]
        print(f"   casos      nueva={it['casos_nuevos']:>14,.2f}   base={it['casos_base']:>14,.2f}"
              + (f"   dif={dc:+.2f}%" if dc is not None else "   (sin base)"))
        di = it["dif_incaut_pct"]
        if it["incaut_nuevos"] or it["incaut_base"]:
            print(f"   incautada  nueva={it['incaut_nuevos']:>14,.2f}   base={it['incaut_base']:>14,.2f}"
                  + (f"   dif={di:+.2f}%" if di is not None else "   (sin base)"))
        if it["columnas_con_valores_distintos"]:
            print("   columnas con valores distintos:")
            for d in it["columnas_con_valores_distintos"]:
                print(f"      {d['columna']}:")
                if d["solo_nuevos"]:
                    print(f"         solo en lo nuevo: {d['solo_nuevos']}")
                if d["solo_base"]:
                    print(f"         solo en la base  : {d['solo_base']}")
        else:
            print("   valores unicos: iguales en todas las columnas")
        if it["relleno_no_reportado"]:
            print("   relleno de NO REPORTADO (no es desviacion):")
            for d in it["relleno_no_reportado"]:
                print(f"      {d['columna']}: la base tenia {d['base_tenia']}, "
                      f"ahora {d['solo_nuevos']}")
        if it["clase_sitio_corregidas"]:
            print(f"   clase_sitio corregido (valor del portal): {it['clase_sitio_corregidas']:,} filas")
            for antes, despues in it["clase_sitio_ejemplos"]:
                print(f"      {antes!r} -> {despues!r}")
    if informe["relleno_no_reportado"]:
        print(f"\nRelleno de NO REPORTADO: {informe['relleno_no_reportado']:,} filas "
              f"-> SAN ANDRES/INSULAR o NORTE DE SANTANDER/ANDINA")
        print("   (la base actual todavia las tiene como NO REPORTADO / SIN REGION; "
              "no es una desviacion, es el relleno pedido)")


# --------------------------------------------------------------------------- #
def ruta_relativa(ruta: Path) -> str:
    """Ruta relativa al proyecto, si se puede; si no, la ruta tal cual."""
    try:
        return str(ruta.resolve().relative_to(ROOT))
    except ValueError:
        return str(ruta)


def main() -> int:
    ap = argparse.ArgumentParser(description="Consolida las sabanas SIEDCO.")
    ap.add_argument("--crudo", help="carpeta con los XLSX (por defecto DataBase/crudo)")
    ap.add_argument("--destino", help="carpeta donde escribir Delitos.csv y hecho.csv "
                                      "(por defecto DataBase)")
    ap.add_argument("--solo-validar", action="store_true",
                    help="compara contra la base sin escribir nada")
    args = ap.parse_args()

    destino_dir = Path(args.destino) if args.destino else (ROOT / "DataBase")
    ruta_delitos = destino_dir / "Delitos.csv"
    ruta_hecho = destino_dir / "hecho.csv"

    crudo = Path(args.crudo) if args.crudo else CRUDO
    print(f"Leyendo sabanas de {crudo}")
    ref = Referencia.desde_base(HECHO)
    if not ref.columnas:
        print(f"AVISO: no se pudo leer {HECHO}; se continua sin referencias de la base.",
              file=sys.stderr)
    else:
        print(f"Referencia: {len(ref.columnas)} columnas, {len(ref.por_delito)} delitos, "
              f"{len(ref.depto_region)} departamentos")
    catalogo = json.loads(CATALOGO.read_text(encoding="utf-8")) if CATALOGO.is_file() else {}

    encontrados = descubrir_archivos(crudo)
    if not encontrados:
        print(f"No hay XLSX en {crudo}", file=sys.stderr)
        return 1
    print(f"Encontrados {len(encontrados)} archivos")

    lim = Limpiador(ref)
    informe = {"archivos": [], "relleno_no_reportado": 0}
    todos: list[dict] = []
    for ruta, tematica, anio in encontrados:
        print(f"-> {ruta_relativa(ruta)}")
        cons = consolidar_archivo(ruta, tematica, anio, ref, lim, catalogo, informe)
        todos.extend(cons.salida())

    print(f"\nTotal registros consolidados: {len(todos):,}")
    n_dups = marcar_duplicados(todos)
    print(f"Filas duplicadas (es_duplicado=1): {n_dups:,}")
    items = validar(todos, ref)
    imprimir_validacion(items, informe)

    if lim.sin_resolver:
        print("\nValores que no se pudieron resolver contra la base:")
        for (col, orig, destino), n in lim.sin_resolver.most_common(20):
            print(f"   {col}: {orig!r} -> {destino!r} ({n} valor(es) distinto(s))")

    if args.solo_validar:
        print("\n--solo-validar: no se escribe nada.")
        return 0

    print(f"\nEscribiendo {ruta_delitos} (23 columnas) y {ruta_hecho} (22)...")
    info = escribir(todos, ruta_delitos, ruta_hecho)
    print(f"   Delitos.csv: {info['registros']:,} filas ({info['duplicados']:,} con es_duplicado=1)")
    print(f"   hecho.csv  : {info['registros'] - info['duplicados']:,} filas")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
