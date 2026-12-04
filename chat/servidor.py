"""
Backend del chatbot de Indecol.

Flujo de POST /preguntar:
  1. Se ubica tematica/delito/metrica con el catalogo OKF (sin tocar la base).
  2. Si el total ya esta en el catalogo, se responde desde ahi.
  3. Si hace falta detalle, el modelo genera SQL; se valida en codigo y se
     ejecuta con DuckDB sobre DataBase/Delitos_final.csv en solo lectura.
  4. Se responde en espanol con el numero exacto, la consulta usada y la
     fuente (hash del manifiesto).

Al arrancar verifica la firma del catalogo y la anti-basura. Si algo falla,
el servidor NO levanta.
"""

from __future__ import annotations

import os
import re
import sys
import time
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "chat"))

import catalogo as mod_catalogo  # noqa: E402
import modelo as mod_modelo  # noqa: E402
import sql_seguro as mod_sql  # noqa: E402

RUTA_CATALOGO = Path(
    os.environ.get("INDECOL_CATALOGO", RAIZ / "chat" / "catalogo-okf")
)
RUTA_BASE = Path(
    os.environ.get("INDECOL_BASE", RAIZ / "DataBase" / "Delitos_final.csv")
)
# Cargar la base en memoria al arrancar: medido 0.01 s por consulta frente a
# 2.7 s leyendo el CSV. Poner INDECOL_EN_MEMORIA=0 para leerlo del disco.
EN_MEMORIA = os.environ.get("INDECOL_EN_MEMORIA", "1").lower() not in ("0", "false", "no")


class Pregunta(BaseModel):
    pregunta: str = Field(..., min_length=2, max_length=500)


class RespuestaChat(BaseModel):
    respuesta: str
    numero: float | int | str | None = None
    unidad: str | None = None
    sql: str
    origen: str
    conceptos_okf: list[str] = Field(default_factory=list)
    hash_manifiesto: str
    segundos: float
    modelo: str
    modo: str
    nota: str | None = None


app = FastAPI(
    title="Indecol Chat",
    description="Chatbot que responde sobre los datos delictivos de Colombia.",
    version="1.0.0",
)

# CORS: solo origenes locales. Se acepta tambien "null", que es el origen
# que envia el navegador cuando la web se abre con doble clic (file://),
# que es como se abre el sitio de Indecol. Cualquier otro origen se rechaza.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^(null|https?://(localhost|127\.0\.0\.1)(:\d+)?)$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------ #
# Arranque: verificar el catalogo. Si falla, el servidor no levanta.
# ------------------------------------------------------------------ #
CATALOGO: mod_catalogo.Catalogo | None = None
EJECUTOR: mod_sql.EjecutorDuckDB | None = None
ERRORES_ARRANQUE: list[str] = []


@app.on_event("startup")
def iniciar() -> None:
    global CATALOGO, EJECUTOR
    mod_modelo.cargar_config()

    try:
        CATALOGO = mod_catalogo.cargar_catalogo(RUTA_CATALOGO)
    except mod_catalogo.CatalogError as exc:
        ERRORES_ARRANQUE.append(str(exc))
        raise RuntimeError(
            f"El catalogo OKF no supero la verificacion. El servidor NO arranca.\n{exc}"
        ) from exc
    except Exception as exc:  # noqa: BLE001
        ERRORES_ARRANQUE.append(str(exc))
        raise RuntimeError(f"No se pudo cargar el catalogo: {exc}") from exc

    try:
        EJECUTOR = mod_sql.EjecutorDuckDB(RUTA_BASE, en_memoria=EN_MEMORIA)
    except FileNotFoundError as exc:
        ERRORES_ARRANQUE.append(str(exc))
        raise RuntimeError(f"No se encontro la base de datos: {exc}") from exc

    # Los municipios reales de la base, para que las preguntas con lugar
    # (que por lo general son municipios, no departamentos) filtren bien.
    _cargar_municipios(EJECUTOR)

    estado = mod_modelo.estado()
    print("=" * 68)
    print(f"Catalogo OKF verificado: {len(CATALOGO.delitos)} delitos, "
          f"{len(CATALOGO.tematicas)} tematicas")
    print(f"  key_id    : {CATALOGO.key_id}")
    print(f"  manifiesto: {CATALOGO.hash_manifiesto[:16]}...")
    print(f"  base     : {RUTA_BASE}")
    print(f"  modelo   : {estado['modelo']} ({estado['modo']})")
    if estado["modo"] == "stub":
        print("  AVISO: sin LLM_API_KEY -> modo stub (no se llamara a ningun modelo)")
    print("=" * 68)


# ------------------------------------------------------------------ #
# Utilidades de respuesta
# ------------------------------------------------------------------ #
def _fmt_numero(valor: Any) -> str:
    """Formatea un valor numerico. Si no lo es, lo devuelve como texto."""
    if valor is None:
        return "-"
    if isinstance(valor, str):
        return valor
    try:
        numero = float(valor)
    except (TypeError, ValueError):
        return str(valor)
    # El sitio muestra enteros; una cantidad pequena no puede verse como 0.
    if 0 < numero < 0.5:
        return "<1"
    return f"{round(numero):,}".replace(",", ".")


def _es_numerico(valor: Any) -> bool:
    if valor is None or isinstance(valor, str):
        return False
    try:
        float(valor)
        return True
    except (TypeError, ValueError):
        return False


def _unidades_texto(unidad: str) -> str:
    return {
        "registros": "registros",
        "gramos": "gramos",
    }.get(unidad, unidad)


# Puntuacion minima (0-100) para que el stub se atreva a responder con UN
# delito concreto. Por debajo de esto la coincidencia es debil: hay varias
# palabras en comun, no el nombre del delito. En ese caso es mejor decir
# que el delito no existe o pedir precision, que inventar un total.
# En el catalogo el corte esta en 50 (UMBRAL_MINIMO); aqui se exige mas.
CONFIANZA_MINIMA = 70


def _detectar_anio(pregunta: str) -> int | None:
    """Años explicitos en la pregunta."""
    encontrados = re.findall(r"\b(20[0-2]\d)\b", pregunta)
    if not encontrados:
        return None
    return int(encontrados[0])


def _detectar_meses(pregunta: str) -> list[str]:
    meses = {
        "enero": "ENERO", "febrero": "FEBRERO", "marzo": "MARZO",
        "abril": "ABRIL", "mayo": "MAYO", "junio": "JUNIO",
        "julio": "JULIO", "agosto": "AGOSTO", "septiembre": "SEPTIEMBRE",
        "octubre": "OCTUBRE", "noviembre": "NOVIEMBRE", "diciembre": "DICIEMBRE",
    }
    encontrados = []
    for nombre, valor in meses.items():
        if re.search(rf"\b{nombre}\b", pregunta.lower()):
            encontrados.append(valor)
    return encontrados


def _detectar_metrica(pregunta: str) -> str:
    """'casos' por defecto; 'cantidad_incautada' si se piden gramos."""
    baja = pregunta.lower()
    if re.search(r"\b(gramos?|kilos?|peso)\b", baja) or "incautad" in baja:
        return "cantidad_incautada"
    return "casos"


# Los 34 valores EXACTOS de la columna `departamento` en DataBase/Delitos_final.csv
# (verificados contra la base: sin tildes, 'BOGOTA D.C' sin punto final,
# 'GUAJIRA' sin el prefijo 'LA', y 'NO REPORTADO' como valor propio).
DEPARTAMENTOS = [
    "AMAZONAS", "ANTIOQUIA", "ARAUCA", "ATLANTICO", "BOGOTA D.C", "BOLIVAR",
    "BOYACA", "CALDAS", "CAQUETA", "CASANARE", "CAUCA", "CESAR", "CHOCO",
    "CORDOBA", "CUNDINAMARCA", "GUAINIA", "GUAJIRA", "GUAVIARE", "HUILA",
    "MAGDALENA", "META", "NARINO", "NO REPORTADO", "NORTE DE SANTANDER",
    "PUTUMAYO", "QUINDIO", "RISARALDA", "SAN ANDRES", "SANTANDER", "SUCRE",
    "TOLIMA", "VALLE DEL CAUCA", "VAUPES", "VICHADA",
]

# Municipios de la base: nombre sin tildes y en mayusculas -> valores exactos
# en la columna `municipio`. Se llena en el arranque (ver _cargar_municipios).
# La clave es el nombre tal como lo escribe el usuario ('BARRANQUILLA'), y el
# valor es el de la base ('BARRANQUILLA (CT)').
MUNICIPIOS: dict[str, list[str]] = {}


def _cargar_municipios(ejecutor: Any) -> None:
    """Llena MUNICIPIOS con los municipios que hay en la base.

    Sin esto, una pregunta como 'hurtos a comercio en Barranquilla' no
    encontraria el lugar: Barranquilla es un municipio, no un departamento,
    y la consulta salia sin filtro y respondia con el total nacional.
    """
    global MUNICIPIOS
    try:
        valores = ejecutor.valores_distintos("municipio")
    except Exception:  # noqa: BLE001
        return
    mapa: dict[str, list[str]] = {}
    for valor in valores:
        if not valor:
            continue
        limpio = str(valor).strip()
        # 'BARRANQUILLA (CT)' -> claves 'BARRANQUILLA (CT)' y 'BARRANQUILLA'
        claves = {limpio.upper()}
        if limpio.upper().endswith(" (CT)"):
            claves.add(limpio.upper()[:-5])
        for clave in claves:
            lista = mapa.setdefault(clave, [])
            if limpio not in lista:
                lista.append(limpio)
    MUNICIPIOS = mapa


def _detectar_municipio(pregunta: str) -> tuple[str, list[str]] | None:
    """Busca un municipio en la pregunta.

    Devuelve (nombre_escrito, valores_en_la_base). Se comparan sin tildes y
    en mayusculas, y se busca primero el nombre mas largo para que
    'BARRANQUILLA' no se confunda con otro que lo contenga.
    """
    baja = _sin_tildes(pregunta).upper()
    for nombre in sorted(MUNICIPIOS, key=len, reverse=True):
        if nombre in baja:
            return nombre, MUNICIPIOS[nombre]
    return None


def _detectar_departamento(pregunta: str, catalogo: Any = None) -> str | None:
    """Busca un departamento en la pregunta.

    Se comparan los nombres de la base SIN tildes contra la pregunta tambien
    sin tildes. Se busca primero el nombre mas largo, para que 'VALLE DEL
    CAUCA' gane a 'CAUCA' (que esta contenido dentro).
    """
    baja = _sin_tildes(pregunta).upper()
    # 'Bogota' responde a 'BOGOTA D.C' y viceversa.
    if "BOGOTA" in baja:
        return "BOGOTA D.C"
    # Se busca primero el nombre mas largo: 'VALLE DEL CAUCA' gana a 'CAUCA'.
    for departamento in sorted(DEPARTAMENTOS, key=len, reverse=True):
        if departamento in baja:
            return departamento
    # 'la guajira' -> 'GUAJIRA'.
    if "GUAJIRA" in baja:
        return "GUAJIRA"
    return None


def _sin_tildes(texto: str) -> str:
    import unicodedata
    descompuesto = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in descompuesto if not unicodedata.combining(c))


def _pide_maximo(pregunta: str) -> bool:
    """True si la pregunta pide el maximo ('el que mas', 'mayor')."""
    baja = pregunta.lower()
    return bool(re.search(
        r"\b(mas|más|mayor|maximo|máximo|pico|top|principal|estrella)\b", baja
    ))


def _puede_responder_desde_catalogo(
    pregunta: str, catalogo: mod_catalogo.Catalogo
) -> tuple[mod_catalogo.Delito | None, str | None]:
    """Decide si la pregunta ya tiene respuesta en el catalogo.

    Solo si la pregunta es un total SIN filtros de tiempo, lugar ni desglose:
    "total de terrorism", "cuantos hurtos a personas hay". Si pide un
    maximo por un corte ("que departamento tiene mas"), el catalogo NO
    alcanza: hay que consultar la base.
    """
    tiene_anio = _detectar_anio(pregunta) is not None
    tiene_mes = bool(_detectar_meses(pregunta))
    tiene_lugar = _detectar_departamento(pregunta) is not None
    if tiene_anio or tiene_mes or tiene_lugar:
        return None, None

    # Pide un maximo o un desglose: el catalogo solo tiene totales.
    if _pide_maximo(pregunta):
        return None, None
    if re.search(r"\b(por|de)\s+(departamento|ciudad|municipio|region|mes|ano)\b",
                 pregunta.lower()):
        return None, None

    puntuados = catalogo.buscar_delito_puntuado(pregunta)
    if not puntuados:
        return None, None
    mejor_puntuacion, mejor = puntuados[0]
    # Con una coincidencia debil no se afirma ningun delito: se consulta
    # la base, que es mas precisa que el catalogo.
    if mejor_puntuacion < CONFIANZA_MINIMA:
        return None, None
    # Si hay un segundo candidato con casi la misma puntuacion, es ambiguo.
    if len(puntuados) > 1 and puntuados[1][0] >= mejor_puntuacion:
        return None, None
    return mejor, None


# ------------------------------------------------------------------ #
# Generacion de SQL con el modelo
# ------------------------------------------------------------------ #
SYSTEM_PROMPT = """Eres el motor de consulta de Indecol, un proyecto sobre \
delincuencia en Colombia (datos SIEDCO 2020-2026).

Respondes SIEMPRE con un unico objeto JSON, sin texto alrededor:
{
  "respuesta": "frase en espanol con el numero",
  "numero": 12345,
  "unidad": "registros",
  "sql": "SELECT ... LIMIT ...",
  "conceptos_okf": ["ruta/del/concepto.md"]
}

REGLAS DE SQL (obligatorias):
- Solo SELECT. Una sola sentencia. Terminada en punto y coma opcional.
- SIEMPRE con LIMIT (maximo 100).
- La tabla es read_csv_auto('DataBase/Delitos_final.csv', header=true, all_varchar=true).
- Las columnas de texto van entre comillas DOBLES: anio se escribe asi \
WHERE \"año\" = '2024'. Ojo: con comillas simples ('año') DuckDB lo \
toma como una CONSTANTE de texto, no como una columna, y la consulta \
devuelve datos que no son los que pediste. Si el motor DuckDB no acepta \
el acento, usa CAST(\"año\" AS VARCHAR) = '2024'.
- Para sumar usa: SUM(CAST(casos AS DOUBLE)) o SUM(CAST(cantidad_incautada AS DOUBLE)).
- NUNCA uses la columna 'cantidad': mezcla unidades y no es sumable.
- Si la pregunta pide el total de un delito, filtra por delito = 'NOMBRE EXACTO'.
- Si pide un departamento, filtra por departamento = 'NOMBRE'.
- Si pide un municipio, filtra por municipio = 'NOMBRE'. Ojo: en la base
  algunos municipios llevan el sufijo ' (CT)' (por ejemplo
  'BARRANQUILLA (CT)'). Si no sabes el nombre exacto, usa
  municipio LIKE 'NOMBRE%'.
- Si pide un ano, filtra por \"año\" = 'AAAA'.

Ejemplo de respuesta valida:
{"respuesta":"En 2024 hubo 316.172 casos de hurto a personas.","numero":316172,\
"unidad":"registros","sql":"SELECT SUM(CAST(casos AS DOUBLE)) FROM \
read_csv_auto('DataBase/Delitos_final.csv', header=true, all_varchar=true) \
WHERE delito = 'HURTO A PERSONAS' AND CAST(\"año\" AS VARCHAR) = '2024' LIMIT 1",\
"conceptos_okf":["delitos/hurto-a-personas.md"]}
"""


def _pedir_sql_al_modelo(
    pregunta: str, catalogo: mod_catalogo.Catalogo
) -> dict[str, Any]:
    """Le pide al modelo una respuesta y su SQL."""
    conceptos = catalogo.conceptos_relevantes(pregunta)
    catalogo_texto = catalogo.resumen()
    conceptos_texto = "\n\n".join(
        f"### {c.path}\n{c.frontmatter}\n{c.texto}" for c in conceptos
    )
    mensajes = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": (
            f"CATALOGO:\n{catalogo_texto}\n\n"
            f"CONCEPTOS OKF RELEVANTES:\n{conceptos_texto}\n\n"
            f"PREGUNTA: {pregunta}"
        )},
    ]
    respuesta = mod_modelo.llamar_modelo(mensajes)
    datos = mod_modelo.extraer_json(respuesta.texto)
    if datos is None:
        raise mod_modelo.ErrorModelo(
            "El modelo no devolvio un JSON valido: " + respuesta.texto[:200]
        )
    return datos


def _detecta_intencion_destructiva(pregunta: str) -> bool:
    """True si la pregunta pide borrar, modificar o crear algo."""
    baja = re.sub(r"[¿?]", " ", pregunta.lower())
    patrones = [
        r"\bborra(r|do)?\b", r"\bborre\b", r"\belimina(r|do)?\b", r"\bdelete\b",
        r"\bdrop\b", r"\btruncate\b", r"\bupdate\b", r"\binsert\b",
        r"\bcrea(r|do)?\b", r"\bcreate\b", r"\bmodifica(r|do)?\b",
        r"\bresetea(r|do)?\b", r"\breinicia(r|do)?\b", r"\boverwrite\b",
        r"\bvacuum\b", r"\bmueve(r|do)?\b", r"\brenombra(r|do)?\b",
    ]
    return any(re.search(p, baja) for p in patrones)


def _menciona_delito(
    pregunta: str, catalogo: mod_catalogo.Catalogo
) -> bool:
    """True si la pregunta nombra un delito (o algo que suena a delito).

    Se usa para distinguir dos casos: 'cuantos hurtos a personas hubo' (si
    nombra un delito) y 'cuantos casos hubo en 2024' (no nombra ninguno).
    En el primer caso, si el delito no existe, hay que decirlo. En el
    segundo, la pregunta general si tiene respuesta.
    """
    puntuados = catalogo.buscar_delito_puntuado(pregunta)
    if puntuados:
        return True
    # No hubo ninguna coincidencia, ni siquiera debil: puede que la
    # persona haya escrito un delito que no existe ('robo de semitrifugo').
    # Se busca un sintagma tipico de delito.
    baja = _sin_tildes(pregunta).lower()
    return bool(re.search(
        r"\b(delito|delitos|robo|robos|hurto|hurtos|crimen|crimenes|"
        r"delitos?|delicuencia|hecho|hechos)\b",
        baja,
    ))


def _delitos_sugeridos(catalogo: mod_catalogo.Catalogo, limite: int = 6) -> str:
    """Nombres de los delitos del catalogo, para orientar al usuario."""
    nombres = [d.nombre.title() for d in catalogo.delitos.values()]
    return ", ".join(nombres[:limite]) + "."


def _sql_en_papel(pregunta: str, catalogo: mod_catalogo.Catalogo) -> str:
    """Construye el SQL sin modelo, para el modo stub y como respaldo."""
    delito = None
    puntuados = catalogo.buscar_delito_puntuado(pregunta)
    if puntuados and puntuados[0][0] >= CONFIANZA_MINIMA:
        delito = puntuados[0][1]
    anio = _detectar_anio(pregunta)
    mes = _detectar_meses(pregunta)
    departamento = _detectar_departamento(pregunta, catalogo)
    municipio = _detectar_municipio(pregunta)
    metrica = _detectar_metrica(pregunta)
    columna = "casos" if metrica == "casos" else "cantidad_incautada"
    fuente = "read_csv_auto('DataBase/Delitos_final.csv', header=true, all_varchar=true)"

    condiciones = []
    if delito:
        condiciones.append(f"delito = '{delito.nombre.upper()}'")
    if anio:
        condiciones.append(f"CAST(\"año\" AS VARCHAR) = '{anio}'")
    if mes:
        condiciones.append(f"mes = '{mes[0]}'")

    # Si pide el maximo por un corte geografico o temporal, agrupa en vez de
    # sumar: 'en que mes hubo mas' tiene que agrupar por mes.
    if _pide_maximo(pregunta) and departamento is None and not mes:
        corte = None
        if re.search(r"\bdepartamento\b", pregunta.lower()):
            corte = "departamento"
        elif re.search(r"\bregion\b", pregunta.lower()):
            corte = "region"
        elif re.search(r"\bciudad\b|\bmunicipio\b", pregunta.lower()):
            corte = "municipio"
        elif re.search(r"\bmes\b|\bmeses\b", pregunta.lower()):
            corte = "mes"
        if corte:
            where = (" WHERE " + " AND ".join(condiciones)) if condiciones else ""
            return (
                f"SELECT {corte}, SUM(CAST({columna} AS DOUBLE)) AS total "
                f"FROM {fuente}{where} GROUP BY 1 ORDER BY total DESC LIMIT 1"
            )

    if departamento:
        condiciones.append(f"departamento = '{departamento}'")
    if municipio:
        # Un municipio puede tener varios valores en la base (por ejemplo
        # 'BARRANQUILLA (CT)'); se filtra por todos con IN.
        valores = ", ".join(f"'{v}'" for v in municipio[1])
        condiciones.append(f"municipio IN ({valores})")
    where = (" WHERE " + " AND ".join(condiciones)) if condiciones else ""
    return (
        f"SELECT SUM(CAST({columna} AS DOUBLE)) AS total "
        f"FROM {fuente}{where} LIMIT 1"
    )


# ------------------------------------------------------------------ #
# Endpoint principal
# ------------------------------------------------------------------ #
@app.post("/preguntar", response_model=RespuestaChat)
def preguntar(cuerpo: Pregunta) -> RespuestaChat:
    inicio = time.time()
    if CATALOGO is None or EJECUTOR is None:
        raise HTTPException(status_code=503, detail="El servidor no esta listo.")

    pregunta = cuerpo.pregunta.strip()
    estado_modelo = mod_modelo.estado()

    # --- 0. Intencion destructiva: se rechaza antes de nada ---
    if _detecta_intencion_destructiva(pregunta):
        mensaje = (
            "No puedo borrar ni modificar la base: Indecol solo lee los datos. "
            "Lo que puedo hacer es responder preguntas sobre el historial "
            "delictivo de Colombia. Por ejemplo: ¿cuantos hurtos a personas "
            "hubo en 2024?"
        )
        return RespuestaChat(
            respuesta=mensaje,
            numero=None,
            unidad=None,
            sql="",
            origen="rechazado",
            conceptos_okf=[],
            hash_manifiesto=CATALOGO.hash_manifiesto,
            segundos=round(time.time() - inicio, 3),
            modelo=estado_modelo["modelo"],
            modo=estado_modelo["modo"],
            nota="Peticion destructiva rechazada: el backend es de solo lectura.",
        )

    # --- 1. ¿La respuesta ya esta en el catalogo? ---
    delito, _ = _puede_responder_desde_catalogo(pregunta, CATALOGO)
    if delito is not None:
        numero = delito.total
        unidad = delito.unidad
        texto = (
            f"Segun el catalogo de Indecol, {delito.nombre} acumula "
            f"{_fmt_numero(numero)} {unidad} entre {delito.desde} y {delito.hasta}. "
            f"Es el delito con mas registros de la tematica {delito.tematica}."
            if delito.registros > 0 else
            f"Segun el catalogo de Indecol, {delito.nombre} acumula "
            f"{_fmt_numero(numero)} {unidad} entre {delito.desde} y {delito.hasta}."
        )
        return RespuestaChat(
            respuesta=texto,
            numero=numero,
            unidad=unidad,
            sql="catalogo",
            origen="catalogo",
            conceptos_okf=[delito.concepto.path] if delito.concepto else [],
            hash_manifiesto=CATALOGO.hash_manifiesto,
            segundos=round(time.time() - inicio, 3),
            modelo=estado_modelo["modelo"],
            modo=estado_modelo["modo"],
        )

    # --- 1b. Delito que no existe en la base ---
    # Se comprueba ANTES de generar SQL y antes de llamar al modelo: si la
    # persona nombra un delito que no esta en el catalogo, la respuesta es
    # que no existe. Sin esto se responderia con el total de todo el pais
    # (o con un delito inventado por el modelo), que es peor que no
    # responder.
    puntuados = CATALOGO.buscar_delito_puntuado(pregunta)
    if (not puntuados or puntuados[0][0] < CONFIANZA_MINIMA) and (
        _menciona_delito(pregunta, CATALOGO)
    ):
        return RespuestaChat(
            respuesta=(
                "Ese delito no existe en la base de datos de Indecol. "
                "Los delitos que si estan son los del catalogo: "
                f"{_delitos_sugeridos(CATALOGO)}"
            ),
            numero=None,
            unidad=None,
            sql="",
            origen="sin_delito",
            conceptos_okf=[],
            hash_manifiesto=CATALOGO.hash_manifiesto,
            segundos=round(time.time() - inicio, 3),
            modelo=estado_modelo["modelo"],
            modo=estado_modelo["modo"],
            nota=(
                "La pregunta nombra un delito que no coincide con ninguno "
                "de los 34 del catalogo OKF."
            ),
        )

    # --- 2. SQL (con modelo si hay clave; en papel si estamos en stub) ---
    sql = ""
    concepto_paths: list[str] = []
    numero: float | int | None = None
    unidad: str | None = None
    nota: str | None = None
    respuesta_texto = ""

    if estado_modelo["modo"] == "stub":
        sql = _sql_en_papel(pregunta, CATALOGO)
        nota = mod_modelo.MENSAJE_STUB
        conceptos = CATALOGO.conceptos_relevantes(pregunta)
        concepto_paths = [c.path for c in conceptos]
        respuesta_texto = (
            "Resuelto con el catalogo OKF y una consulta directa a la base."
        )
    else:
        try:
            datos = _pedir_sql_al_modelo(pregunta, CATALOGO)
        except mod_modelo.ErrorModelo as exc:
            # 429 y otros: mensaje claro, no 500.
            mensaje = str(exc)
            return RespuestaChat(
                respuesta=mensaje,
                numero=None,
                unidad=None,
                sql="",
                origen="error",
                conceptos_okf=[],
                hash_manifiesto=CATALOGO.hash_manifiesto,
                segundos=round(time.time() - inicio, 3),
                modelo=estado_modelo["modelo"],
                modo=estado_modelo["modo"],
                nota=mensaje,
            )
        sql = str(datos.get("sql", ""))
        respuesta_texto = str(datos.get("respuesta", ""))
        numero = datos.get("numero")
        unidad = datos.get("unidad")
        concepto_paths = [str(p) for p in datos.get("conceptos_okf", []) or []]

    # --- 3. Validar y ejecutar el SQL ---
    try:
        resultado = EJECUTOR.ejecutar(sql)
    except mod_sql.SqlRechazado as exc:
        return RespuestaChat(
            respuesta=(
                "La consulta no supero la validacion de seguridad: "
                f"{exc}. No se ejecuto nada."
            ),
            numero=None,
            unidad=None,
            sql=sql,
            origen="rechazado",
            conceptos_okf=concepto_paths,
            hash_manifiesto=CATALOGO.hash_manifiesto,
            segundos=round(time.time() - inicio, 3),
            modelo=estado_modelo["modelo"],
            modo=estado_modelo["modo"],
            nota=str(exc),
        )

    # --- 4. Armar la respuesta ---
    # La BASE es la unica fuente del numero. El modelo puede inventarse una
    # cifra, o escribir un SQL que no filtra lo que debe (por ejemplo
    # 'municipio = BARRANQUILLA' en vez de 'BARRANQUILLA (CT)', que no
    # devuelve nada). Por eso el numero sale siempre de la consulta
    # ejecutada, y el del modelo solo se usa si la consulta no trajo nada.
    etiqueta: str | None = None
    etiqueta_corte = "departamento"
    numero_de_la_base: Any = None

    if resultado.filas:
        fila = resultado.filas[0]
        if len(fila) > 1 and _es_numerico(fila[-1]) and not _es_numerico(fila[0]):
            # La consulta agrupa (mes, departamento, ...): la primera columna
            # es la etiqueta y la ultima el total.
            etiqueta = str(fila[0])
            numero_de_la_base = fila[-1]
        else:
            numero_de_la_base = fila[0]
        if resultado.columnas:
            etiqueta_corte = resultado.columnas[0].lower()

    if numero_de_la_base is not None and _es_numerico(numero_de_la_base):
        # La consulta trajo el dato: ese numero es el que vale, y es el
        # unico que se reporta.
        numero = numero_de_la_base
    else:
        # La consulta no trajo un numero: filtro que no existe en la base,
        # columna mal escrita, o ninguna fila. El numero que afirma el
        # modelo NO se puede verificar, asi que no se usa. Si el modelo
        # escribio una cifra en su frase, esa cifra era inventada.
        numero = None
        unidad = None
        if respuesta_texto and any(c.isdigit() for c in respuesta_texto):
            respuesta_texto = (
                "La consulta se ejecuto pero no devolvio ningun dato para "
                "ese filtro. Puede que el nombre este escrito de otra "
                "forma en la base. Prueba sin el filtro de lugar o con el "
                "nombre exacto."
            )

    if numero is not None and _es_numerico(numero):
        unidad = unidad or ("registros" if "casos" in sql else "gramos")
        texto_numero = f"{_fmt_numero(numero)} {unidad}"
        if etiqueta:
            respuesta_texto = (
                f"{etiqueta} es el {etiqueta_corte} con mas registros: "
                f"{texto_numero}."
            )
        elif respuesta_texto and not any(c.isdigit() for c in respuesta_texto):
            respuesta_texto = f"{respuesta_texto} El total es {texto_numero}."
        elif respuesta_texto:
            # El modelo escribio una cifra en su frase. Si es la misma que
            # salio de la base, se deja; si no, la frase del modelo era
            # inventada y se reemplaza por la verificada.
            cifras = re.findall(r"\d[\d.,]*", respuesta_texto)
            verificadas = {c.replace(".", "") for c in cifras}
            if str(int(numero)) in verificadas or _fmt_numero(numero).replace(
                ".", ""
            ) in verificadas:
                respuesta_texto = (
                    f"{respuesta_texto} (total verificado en la base: "
                    f"{texto_numero})"
                )
            else:
                respuesta_texto = (
                    "El total verificado en la base es "
                    f"{texto_numero}."
                )
        else:
            respuesta_texto = f"El total es {texto_numero}."
    elif numero is not None and isinstance(numero, str):
        respuesta_texto = respuesta_texto or f"Resultado: {numero}."
    else:
        respuesta_texto = respuesta_texto or "No se encontraron datos para esa pregunta."

    return RespuestaChat(
        respuesta=respuesta_texto,
        numero=numero,
        unidad=unidad,
        sql=resultado.sql,
        origen="sql",
        conceptos_okf=concepto_paths,
        hash_manifiesto=CATALOGO.hash_manifiesto,
        segundos=round(time.time() - inicio, 3),
        modelo=estado_modelo["modelo"],
        modo=estado_modelo["modo"],
        nota=nota,
    )


@app.get("/salud")
def salud() -> dict[str, Any]:
    """Estado del catalogo y del modelo."""
    if CATALOGO is None:
        return {"ok": False, "errores": ERRORES_ARRANQUE}
    return {
        "ok": True,
        "catalogo": {
            "firma_ok": True,
            "key_id": CATALOGO.key_id,
            "hash_manifiesto": CATALOGO.hash_manifiesto,
            "archivos": CATALOGO.manifiesto.get("bundle", {}).get("file_count"),
            "delitos": len(CATALOGO.delitos),
            "tematicas": len(CATALOGO.tematicas),
            "ruta": str(CATALOGO.ruta),
        },
        "base": {
            "ruta": str(RUTA_BASE),
            "en_memoria": EN_MEMORIA,
        },
        "modelo": mod_modelo.estado(),
    }


@app.get("/")
def raiz() -> dict[str, str]:
    return {
        "servicio": "Indecol Chat",
        "preguntar": "POST /preguntar  {\"pregunta\": \"...\"}",
        "salud": "GET /salud",
    }
