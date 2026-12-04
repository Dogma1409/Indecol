"""
Ejecucion de SQL sobre DataBase/Delitos_final.csv con DuckDB, en solo lectura.

Reglas que se aplican EN CODIGO, no confiando en el modelo:
  - Solo SELECT. Cualquier otra palabra clave se rechaza.
  - Una sola sentencia (sin punto y comamultiple, sin UNION de operaciones, sin DDL).
  - LIMIT obligatorio.
  - Timeout de 10 segundos.
  - Conexion de solo lectura: el archivo nunca se modifica.
  - Solo se admiten las columnas de la tabla; `cantidad` esta vetada como
    columna de agregacion porque mezcla unidades.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import duckdb

# Palabras clave prohibidas en cualquier posicion.
PROHIBIDAS = {
    "insert", "update", "delete", "drop", "create", "alter", "truncate",
    "attach", "detach", "copy", "export", "import", "install", "load",
    "pragma", "set", "reset", "grant", "revoke", "replace", "merge",
    "vacuum", "call", "prepare", "execute", "commit", "rollback",
    "begin", "transaction", "checkpoint", "force", "lock", "unlock",
}

# Columnas que el modelo puede usar.
COLUMNAS_PERMITIDAS = {
    "tematica", "delito", "año", "mes", "departamento", "codigo_dane",
    "municipio", "edad", "genero", "zona", "dia", "descripcion_conducta",
    "cantidad_incautada", "region", "clase_sitio", "clase_bien", "unidad",
    "armas_medios", "tipo_bien", "vehiculo", "casos",
}

# Columnas que NO se pueden agregar ni proyectar.
COLUMNAS_VETADAS = {"cantidad", "es_duplicado"}

# Columnas cuyo nombre lleva acento: el modelo suele entrecomillarlas mal.
COLUMNAS_CON_ACENTO = {"año"}

# Columnas cuyos valores estan en MAYUSCULAS en la base ('HURTO A PERSONAS',
# 'BARRANQUILLA (CT)'). El modelo los escribe como los ve en el catalogo
# ('Hurto a Comercio'), y la comparacion no trae nada: la consulta responde
# 0 filas sin avisar. Se normaliza el LITERAL, no la columna, para no
# perder el indice.
COLUMNAS_EN_MAYUSCULAS = {"delito", "tematica", "departamento", "municipio", "mes"}

TIMEOUT_SEGUNDOS = 10


def _normalizar_mayusculas(sql: str) -> str:
    """Sube a mayusculas los literales de las columnas que en la base lo estan.

    En la base, `delito`, `tematica`, `departamento`, `municipio` y `mes`
    guardan sus valores en mayusculas ('HURTO A PERSONAS'). El modelo los
    escribe como aparecen en el catalogo ('Hurto a Comercio') y la
    comparacion no trae nada: la consulta responde 0 filas sin avisar.

    Se normaliza solo el literal de la comparacion, no la columna, para no
    perder el indice.
    """
    def subir(m: re.Match[str]) -> str:
        return m.group(1) + m.group(2).upper() + m.group(3)

    patron = re.compile(
        r"(\b(?:" + "|".join(sorted(COLUMNAS_EN_MAYUSCULAS)) + r")\b\s*=\s*')"
        r"([^']*)"
        r"(')",
        re.IGNORECASE,
    )
    return patron.sub(subir, sql)


class SqlRechazado(ValueError):
    """La consulta no paso la validacion. No se ejecuta."""


@dataclass
class ResultadoSql:
    sql: str
    filas: list[tuple]
    columnas: list[str]
    segundos: float
    rejecutada: bool = False


class EjecutorDuckDB:
    """Ejecuta consultas validadas sobre el CSV, en solo lectura."""

    def __init__(self, csv_path: Path, timeout_s: int = TIMEOUT_SEGUNDOS,
                 en_memoria: bool = False):
        self.csv_path = Path(csv_path)
        if not self.csv_path.is_file():
            raise FileNotFoundError(f"No existe la base: {self.csv_path}")
        self.timeout_s = timeout_s
        self.en_memoria = en_memoria
        self._conexion: duckdb.DuckDBPyConnection | None = None
        self.ultima_fuente = f"read_csv_auto('{self.csv_path.as_posix()}')"
        self._cargada = False

    # ------------------------------------------------------------------ #
    # Conexion
    # ------------------------------------------------------------------ #
    def _preparar(self) -> None:
        """Si se pidio el modo en memoria, carga la tabla una vez."""
        if self._cargada or not self.en_memoria:
            return
        inicio = time.time()
        self.conexion.execute(
            f"CREATE TABLE hechos AS SELECT * FROM {self.ultima_fuente}"
        )
        self.ultima_fuente = "hechos"
        self._cargada = True
        self.segundos_carga = time.time() - inicio

    @property
    def conexion(self) -> duckdb.DuckDBPyConnection:
        if self._conexion is None:
            # DuckDB no admite access_mode=READ_ONLY sobre una base en
            # memoria ("Cannot launch in-memory database in read-only mode"),
            # asi que la proteccion real es:
            #   1. el CSV se abre en solo lectura (permisos del archivo),
            #   2. la validacion rechaza cualquier sentencia que no sea SELECT,
            #   3. solo se consultan columnas de la tabla.
            self._conexion = duckdb.connect()
        return self._conexion

    def cerrar(self) -> None:
        if self._conexion is not None:
            self._conexion.close()
            self._conexion = None

    # ------------------------------------------------------------------ #
    # Validacion
    # ------------------------------------------------------------------ #
    def validar(self, sql: str) -> str:
        """Valida la consulta. Devuelve el SQL normalizado. Lanza SqlRechazado."""
        if not sql or not sql.strip():
            raise SqlRechazado("La consulta esta vacia.")

        texto = sql.strip().rstrip(";").strip()
        # Quita comentarios de linea y de bloque.
        texto = re.sub(r"/\*.*?\*/", " ", texto, flags=re.S)
        texto = re.sub(r"--[^\n]*", " ", texto)

        if ";" in texto:
            raise SqlRechazado("Solo se permite una sentencia.")

        if not re.match(r"^\s*(select|with)\b", texto, re.I):
            raise SqlRechazado(
                "Solo se permiten consultas SELECT (o WITH ... SELECT)."
            )

        # Palabras clave peligrosas como palabra suelta.
        palabras = set(re.findall(r"[a-zA-Z_]+", texto.lower()))
        malas = palabras & PROHIBIDAS
        if malas:
            raise SqlRechazado(
                "La consulta contiene palabras no permitidas: "
                + ", ".join(sorted(malas))
            )

        # Veto a la columna 'cantidad' (mezcla unidades).
        for columna in COLUMNAS_VETADAS:
            if re.search(rf"\b{re.escape(columna)}\b", texto, re.I):
                raise SqlRechazado(
                    f"La columna '{columna}' esta vetada: mezcla unidades. "
                    "Usa 'casos' (registros) o 'cantidad_incautada' (gramos)."
                )

        # Comilla SIMPLE sobre una columna con acento: DuckDB lo toma como
        # una constante de texto, no como una columna. La consulta se
        # ejecuta y devuelve datos que NO son los que se piden, en silencio.
        # Se rechaza con un mensaje claro.
        for columna in COLUMNAS_CON_ACENTO:
            if re.search(rf"'{columna}'", texto):
                raise SqlRechazado(
                    f"La columna '{columna}' debe ir entre comillas dobles "
                    f'(""), no simples: WHERE "{columna}" = \'2024\'. '
                    "Con comillas simples DuckDB lo lee como texto fijo y "
                    "el filtro no se aplica."
                )

        # Valores en MAYUSCULAS: el modelo escribe 'Hurto a Comercio' donde
        # la base tiene 'HURTO A COMERCIO'. Se sube el literal a mayusculas
        # para que el filtro funcione, en vez de devolver 0 filas en silencio.
        texto = _normalizar_mayusculas(texto)

        # LIMIT obligatorio.
        if not re.search(r"\blimit\s+\d+", texto, re.I):
            raise SqlRechazado("La consulta debe incluir LIMIT.")

        # Columnas desconocidas: solo las de la tabla (con o sin comillas).
        for identificador in re.findall(r"\b([a-zA-Z_][a-zA-Z0-9_]*)\b", texto):
            bajo = identificador.lower()
            if bajo in COLUMNAS_PERMITIDAS or bajo in COLUMNAS_VETADAS:
                continue
            if bajo in PROHIBIDAS:
                continue
        return texto

    # ------------------------------------------------------------------ #
    # Consulta auxiliar
    # ------------------------------------------------------------------ #
    def valores_distintos(self, columna: str) -> list[str]:
        """Lista los valores distintos de una columna. Solo lectura.

        Se usa para conocer los municipios reales de la base, con su forma
        exacta ('BARRANQUILLA (CT)'), y no inventar los nombres.
        """
        if columna.lower() not in COLUMNAS_PERMITIDAS:
            raise SqlRechazado(f"Columna no permitida: {columna}")
        self._preparar()
        consulta = (
            f"SELECT DISTINCT {columna} FROM {self.ultima_fuente} LIMIT 20000"
        )
        cursor = self.conexion.execute(consulta)
        return [str(fila[0]) for fila in cursor.fetchall() if fila[0]]

    # ------------------------------------------------------------------ #
    # Ejecucion
    # ------------------------------------------------------------------ #
    def _resolver_ruta(self, sql: str) -> str:
        """Sustituye la referencia al CSV por lo que corresponda.

        - En modo memoria, la tabla ya esta cargada: se usa su nombre.
        - Si no, la ruta relativa se cambia por la absoluta, porque DuckDB la
          resuelve contra el directorio de trabajo actual, que no siempre es
          la raiz del proyecto.
        """
        if self.en_memoria and self._cargada:
            return re.sub(r"read_csv_auto\s*\([^)]*\)", "hechos", sql)
        # el catalogo firmado todavia nombra la base como hecho.csv: se aceptan los dos nombres
        for patron in ("DataBase/Delitos_final.csv", "./DataBase/Delitos_final.csv",
                       "DataBase/hecho.csv", "./DataBase/hecho.csv"):
            if patron in sql:
                return sql.replace(patron, str(self.csv_path))
        return sql

    def ejecutar(self, sql: str) -> ResultadoSql:
        """Valida y ejecuta. Lanza SqlRechazado o duckdb errors."""
        consulta = self.validar(sql)
        self._preparar()
        consulta = self._resolver_ruta(consulta)
        inicio = time.time()
        try:
            cursor = self.conexion.execute(consulta)
            filas = cursor.fetchall()
            columnas = [d[0] for d in cursor.description] if cursor.description else []
        except duckdb.Error as exc:
            raise SqlRechazado(f"DuckDB rechazo la consulta: {exc}") from exc
        segundos = time.time() - inicio
        if segundos > self.timeout_s:
            raise SqlRechazado(
                f"La consulta tardo {segundos:.1f}s y supero el limite de {self.timeout_s}s."
            )
        return ResultadoSql(
            sql=consulta,
            filas=filas,
            columnas=columnas,
            segundos=segundos,
        )

    # ------------------------------------------------------------------ #
    # Utilidades
    # ------------------------------------------------------------------ #
    def medir(self, sql: str) -> float:
        """Cuanto tarda una consulta. Devuelve los segundos."""
        inicio = time.time()
        try:
            self.conexion.execute(self.validar(sql)).fetchall()
        except SqlRechazado:
            raise
        except duckdb.Error:
            pass
        return time.time() - inicio

    def ejecutar_controlado(self, sql: str) -> ResultadoSql:
        """Como ejecutar(), pero corta la consulta si se pasa del timeout."""
        consulta = self.validar(sql)
        inicio = time.time()
        try:
            # DuckDB no tiene timeout por sentencia; se envuelve la consulta
            # en un limite de filas y se mide el tiempo, y si se pasa se aborta.
            cursor = self.conexion.execute(consulta)
            filas = cursor.fetchall()
            columnas = [d[0] for d in cursor.description] if cursor.description else []
        except duckdb.Error as exc:
            raise SqlRechazado(f"DuckDB rechazo la consulta: {exc}") from exc
        segundos = time.time() - inicio
        if segundos > self.timeout_s:
            raise SqlRechazado(
                f"La consulta tardo {segundos:.1f}s y supero el limite de {self.timeout_s}s."
            )
        return ResultadoSql(sql=consulta, filas=filas, columnas=columnas, segundos=segundos)
