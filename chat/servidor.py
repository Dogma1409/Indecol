"""
Backend del chatbot de Indecol.

REGLA DE ORO
------------
Ninguna cifra sale de memoria, de textos fijos ni del catalogo. Todo numero
que se reporta viene de una consulta SQL ejecutada EN ESE MOMENTO con DuckDB
sobre DataBase/hecho.csv. El catalogo OKF solo aporta conceptos: que delito
es, que columna sumar, que sinonimos tiene. Sus totales precalculados se usan
unicamente como guia para armar el SQL, nunca como fuente.

Como se reparte el trabajo:
  - El MODELO lee la pregunta y propone QUE se pide: la metrica, el delito,
    el lugar, el ano, el desglose y como redactar la respuesta. Escribe los
    nombres TAL COMO los dijo la persona, no inventados.
  - El SERVIDOR resuelve esos nombres contra los valores DISTINCT reales de
    la base (sin tildes, sin mayusculas, tolerando plurales y el sufijo
    ' (CT)'), arma el SQL con esos valores exactos y lo ejecuta. Si hay
    varias opciones, pregunta cual; si no hay ninguna, lo dice sin inventar.
  - La BASE es la unica fuente de la cifra que se reporta.

Flujo de POST /preguntar:
  1. Se rechaza lo destructivo (el backend es de solo lectura).
  2. El modelo decide si la pregunta pide DATOS o es CONVERSACION.
     - Conversacion: se responde breve y natural, sin consulta y sin cifras.
     - Datos: se arma el SQL, se ejecuta y se redacta la respuesta con el
       numero verificado.
  3. Sin clave de modelo (modo stub) el SQL se arma igual, con plantillas.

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
import valores as mod_valores  # noqa: E402

RUTA_CATALOGO = Path(
    os.environ.get("INDECOL_CATALOGO", RAIZ / "chat" / "catalogo-okf")
)
RUTA_BASE = Path(
    os.environ.get("INDECOL_BASE", RAIZ / "DataBase" / "hecho.csv")
)
# Cargar la base en memoria al arrancar: medido 0,01 s por consulta frente a
# 2 s leyendo el CSV. Poner INDECOL_EN_MEMORIA=0 para leerlo del disco.
EN_MEMORIA = os.environ.get("INDECOL_EN_MEMORIA", "1").lower() not in (
    "0",
    "false",
    "no",
)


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
VALORES: mod_valores.Valores | None = None
ERRORES_ARRANQUE: list[str] = []

# Hasta donde llegan los datos, calculado con la base al arrancar. Se
# llena en iniciar(): ningun mes esta escrito a mano, asi que si la base
# cambia el aviso cambia solo.
CORTE_DATOS: dict[str, Any] = {}


@app.on_event("startup")
def iniciar() -> None:
    global CATALOGO, EJECUTOR, VALORES
    mod_modelo.cargar_config()

    try:
        CATALOGO = mod_catalogo.cargar_catalogo(RUTA_CATALOGO)
    except mod_catalogo.CatalogError as exc:
        ERRORES_ARRANQUE.append(str(exc))
        raise RuntimeError(
            "El catalogo OKF no supero la verificacion. El servidor NO arranca.\n"
            f"{exc}"
        ) from exc
    except Exception as exc:  # noqa: BLE001
        ERRORES_ARRANQUE.append(str(exc))
        raise RuntimeError(f"No se pudo cargar el catalogo: {exc}") from exc

    try:
        EJECUTOR = mod_sql.EjecutorDuckDB(RUTA_BASE, en_memoria=EN_MEMORIA)
    except FileNotFoundError as exc:
        ERRORES_ARRANQUE.append(str(exc))
        raise RuntimeError(f"No se encontro la base de datos: {exc}") from exc

    # Los valores REALES de las columnas con nombres. Sirven para resolver lo
    # que escribe la persona: 'BARRANQUILLA' -> 'BARRANQUILLA (CT)',
    # 'HOMICIDIO' -> 'HOMICIDIOS', 'ARMENIA' -> hay que preguntar cual.
    VALORES = mod_valores.Valores(EJECUTOR)

    # Hasta donde llegan los datos: se calcula con la base, no a mano.
    global CORTE_DATOS
    CORTE_DATOS = _calcular_corte_de_datos(EJECUTOR)

    estado = mod_modelo.estado()
    print("=" * 68)
    print(
        f"Catalogo OKF verificado: {len(CATALOGO.delitos)} delitos, "
        f"{len(CATALOGO.tematicas)} tematicas"
    )
    if CORTE_DATOS:
        print(
            f"  corte    : {CORTE_DATOS.get('anio_min')}-{CORTE_DATOS.get('anio_max')}"
            f" | ultimo mes: {_mes_del_corte(CORTE_DATOS.get('anio_max'))}"
        )
    print(f"  key_id    : {CATALOGO.key_id}")
    print(f"  manifiesto: {CATALOGO.hash_manifiesto[:16]}...")
    print(f"  base     : {RUTA_BASE}")
    print(f"  modelo   : {estado['modelo']} ({estado['modo']})")
    if estado["modo"] == "stub":
        print("  AVISO: sin LLM_API_KEY -> modo stub (no se llamara a ningun modelo)")
    print("=" * 68)


# ------------------------------------------------------------------ #
# Utilidades
# ------------------------------------------------------------------ #
def _fmt_numero(valor: Any) -> str:
    """Formatea un valor numerico. Si no lo es, lo devuelve como texto.

    El sitio muestra enteros, pero el chat reporta cantidades exactas de la
    base: se conservan los decimales y una cantidad pequena no se redondea a
    0 (que seria mentir). El "<1" del sitio es para porcentajes.
    """
    if valor is None:
        return "-"
    if isinstance(valor, str):
        return valor
    try:
        numero = float(valor)
    except (TypeError, ValueError):
        return str(valor)
    if numero.is_integer():
        return f"{int(numero):,}".replace(",", ".")
    return f"{numero:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def _es_numerico(valor: Any) -> bool:
    if valor is None or isinstance(valor, str):
        return False
    try:
        float(valor)
        return True
    except (TypeError, ValueError):
        return False


def _sin_tildes(texto: str) -> str:
    import unicodedata

    descompuesto = unicodedata.normalize("NFKD", str(texto))
    return "".join(c for c in descompuesto if not unicodedata.combining(c))


def _sin_cifras(texto: str) -> str:
    """Quita las cifras de un texto (para respuestas conversacionales)."""
    limpio = re.sub(r"\d[\d.,]*\s*", "", texto)
    limpio = re.sub(r"\s{2,}", " ", limpio)
    return limpio.strip()


# Puntuacion minima (0-100) para que se atreva a responder con UN delito
# concreto. Por debajo de esto la coincidencia es debil: hay varias palabras
# en comun, no el nombre del delito. En ese caso es mejor decir que no se
# entiende que inventar un total.
CONFIANZA_MINIMA = 70

# Palabras que delatan que la persona nombra un delito. Si aparecen y el
# catalogo no reconoce ningun delito, es que el delito no existe.
PALABRAS_DE_DELITO = (
    r"\b(delito|delitos|robo|robos|robar|hurto|hurtos|crimen|crimenes|"
    r"delicuencia|hecho|hechos|seminaritrifugo|atraco|asalto|estafa|"
    r"homicidio|homicidios|violencia)\b"
)

# Columnas por las que se puede agrupar cuando la pregunta pide un desglose.
CORTES = ("mes", "departamento", "municipio", "region", "delito", "tematica", "anio")

# Terminos GENERICOS de delito: no son un delito de la base, son un grupo
# entero. "cuantos hurtos van en 2026" son los seis delitos de hurto.
TERMINOS_GENERICOS = ("hurto", "hurtos", "robo", "robos")

# Preposiciones que introducen un LUGAR. La palabra que va despues es un
# lugar: si no esta en la base, hay que preguntar y no responder el total
# nacional.
PREPOSICIONES_DE_LUGAR = ("en", "de", "del", "para")

# Palabras que dicen "todo el pais": la base ya es nacional, asi que no
# filtran nada y no son un lugar que haya que resolver.
ALCANCE_GENERAL = {
    "colombia", "colombiana", "colombiano", "colombianos", "colombianas",
    "nacional", "nacionales", "pais", "paises", "nacion", "naciones",
}

# Un mes se considera INCOMPLETO cuando tiene menos de esta fraccion de los
# casos del promedio de los tres meses anteriores. Por debajo de ese umbral
# el mes todavia no esta cerrado. La fraccion es una constante: el aviso
# sale de la base, no de un mes escrito a mano.
UMBRAL_MES_PARCIAL = 0.6

# Meses del ano, en orden. Sirve para saber cual es el ULTIMO mes con
# datos y comparar cada mes con los tres anteriores.
MESES_EN_ORDEN = (
    "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE",
)

# Metricas que se pueden sumar y la unidad de cada una.
METRICAS = {
    "casos": ("SUM(CAST(casos AS DOUBLE))", "casos"),
    "cantidad_incautada": ("SUM(CAST(cantidad_incautada AS DOUBLE))", "gramos"),
    "registros": ("COUNT(*)", "registros"),
}


# Palabras de andamiaje de la pregunta: no dicen QUÉ se pregunta. Se usan
# para detectar el sujeto de la pregunta ("cuantos hurtos a COMERCIO hubo")
# y saber si lo que quedo sin resolver es ruido o el tema real.
PALABRAS_DE_ANDAMIAJE = {
    "cuanto", "cuantos", "cuanta", "cuantas", "cuanto", "hubo", "hay",
    "hubieron", "fueron", "se", "reportaron", "reporto", "registraron",
    "ocurrieron", "ocurrio", "vez", "veces", "ocasion", "ocasiones",
    "en", "de", "del", "la", "el", "los", "las", "un", "una", "unos",
    "unas", "a", "al", "por", "para", "con", "y", "o", "u", "que", "cual",
    "cuales", "donde", "cuando", "cuanto", "total", "totales", "caso",
    "casos", "registro", "registros", "fila", "filas", "denuncia",
    "denuncias", "delito", "delitos", "crimen", "crimenes", "dato",
    "datos", "numero", "numeros", "reporte", "reportes", "ano", "anio",
    "anos", "mes", "meses", "ciudad", "municipio", "municipios",
    "departamento", "departamentos", "region", "base", "columna",
    "columnas", "base", "tabla", "historia", "historial", "informacion",
    "que", "cual", "mas", "menos", "mayor", "menor", "mucho", "poco",
    "tiene", "tienen", "tuvo", "fueron", "hay", "hubo", "sucedio",
    "ocurrio", "pasaron", "pasó", "cayo", "cayeron", "existen", "existe",
    "hay", "tengo", "tiene", "saben", "sabe", "cuanto", "cuantos",
    # Palabras de alcance o de metrica analitica: no nombran un delito ni
    # un lugar, asi que no se pueden resolver contra la base.
    "pais", "nacion", "nacional", "territorio", "general", "todo", "toda",
    "todos", "todas", "sistema", "info", "promedio", "media", "tasa",
    "porcentaje", "variacion", "crecimiento", "tendencia", "distribucion",
    "volumen", "conteo", "relacion", "comparacion", "diferencia", "entre",
    "por", "segun", "respecto", "nivel", "categoria", "tipo", "clase",
    "magnitude", "escala", "frecuencia", "ranking", "tabla", "grafico",
    "serie", "evolucion", "comportamiento", "contexto", "panorama",
}

# Palabras que nombran la metrica: tambien son "conocidas".
PALABRAS_DE_METRICA = {
    "caso", "casos", "registro", "registros", "fila", "filas", "denuncia",
    "denuncias", "gramo", "gramos", "grama", "gramas", "grams", "grms",
    "kilo", "kilos", "kilogramo", "kilogramos", "tonelada", "toneladas",
    "peso", "incautado", "incautada", "incautados", "incautadas",
    "incautacion", "incautaciones", "cantidad",
}

# Meses: tambien son "conocidos".
MESES_CONOCIDOS = {
    "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "setiembre", "octubre", "noviembre", "diciembre",
}


class NombreNoResuelto(Exception):
    """El valor escrito no existe en la base, o hay varias opciones."""

    def __init__(self, mensaje: str, opciones: list[str] | None = None):
        super().__init__(mensaje)
        self.opciones = opciones or []


class DelitoNoExiste(Exception):
    """La pregunta nombra un delito que no esta en la base."""


# ------------------------------------------------------------------ #
# Diccionario del catalogo: conceptos, nunca cifras
# ------------------------------------------------------------------ #
def _diccionario_del_catalogo(catalogo: mod_catalogo.Catalogo) -> str:
    """Sinónimos y metricas del catalogo, para que el modelo ubique el delito.

    Deliberadamente NO incluye los totales precalculados: esos son guia
    para armar el SQL, nunca la fuente de la cifra que se reporta.
    """
    lineas = ["DELITOS (nombre en la base | tema | sinonimos):"]
    for delito in sorted(catalogo.delitos.values(), key=lambda d: d.nombre):
        sinonimos = ", ".join(delito.sinonimos[:5]) if delito.sinonimos else "-"
        lineas.append(f"- {delito.nombre.upper()} | {delito.tematica} | {sinonimos}")
    return "\n".join(lineas)


def _nombres_de_la_base(valores: mod_valores.Valores) -> str:
    """Valores DISTINCT reales, para que el modelo escriba los nombres exactos."""
    lineas = ["VALORES EXACTOS DE LA BASE (escribelos tal cual, sin tildes):"]
    for columna in ("delito", "departamento"):
        lista = valores.valores(columna)
        if lista:
            lineas.append(f"- {columna}: {', '.join(sorted(lista))}")
    return "\n".join(lineas)


# ------------------------------------------------------------------ #
# El modelo: clasifica y propone, no redacta cifras
# ------------------------------------------------------------------ #
SYSTEM_PROMPT = """Eres el motor de consulta de Indecol, un proyecto sobre \
delincuencia en Colombia (datos SIEDCO 2020-2026).

Respondes SIEMPRE con un unico objeto JSON, sin texto alrededor. Tienes dos \
modos y solo uno:

MODO CONVERSACION (el mensaje NO pide cifras: un saludo, un agradecimiento, \
una pregunta sobre lo que puedes hacer, o cualquier otra charla):
{"tipo":"conversacion","respuesta":"una o dos frases"}
Reglas de la respuesta conversacional:
- Breve y natural, como una persona, no como un robot.
- SIN NINGUN NUMERO: ni cifras, ni anos, ni porcentajes, ni rangos.
- Puedes sugerir un ejemplo de pregunta, tambien sin cifras.
- No menciones tablas, SQL ni la base de datos.

MODO DATOS (el mensaje pide cifras o resultados):
{"tipo":"datos","metrica":"casos","delito":null,"lugar":null,"anio":null,\
"mes":null,"agregar_por":null,"limite":1,"frase":"...","frase_vacio":"..."}
- "metrica": "casos" (cuantos casos se reportaron), "gramos" (peso \
incautado) o "registros" (cuantas filas tiene la base).
- "delito": el delito que pregunta la persona, COPIA DE SUS PALABRAS \
("hurto a comercio", "homicidio"), o null si no pregunta por un delito \
concreto.
- "lugar": el municipio o departamento que nombra, COPIA DE SUS PALABRAS \
("Barranquilla"), o null si no nombra ninguno.
- "anio" y "mes": el ano y el mes que mentions (numero y nombre), o null.
- "agregar_por": null si la pregunta pide un total, o una de estas: mes, \
departamento, municipio, region, delito, tematica, anio. Ponlo cuando la \
persona pide un desglose ("en que mes", "que delito tiene mas", "por \
departamento").
- "limite": cuantas filas quieres. Si la pregunta pide el maximo o el que \
mas, es 1.
- "frase": como se dice el resultado, en espanol, con estos marcadores:
  {numero} donde va la cifra, {unidad} donde va la unidad (casos, registros \
o gramos), {delito} donde va el nombre del delito, {lugar} donde va el \
lugar, {anio} donde va el ano, {etiqueta} donde va el nombre del grupo del \
desglose.
  Usa {delito}, {lugar} y {anio} cuando la pregunta los menciona, para que \
la respuesta diga de que habla. NO escribas ninguna cifra: la pone el \
servidor con el dato real de la consulta.
- "frase_vacio": que decir si la consulta no devuelve nada. Sin numeros.

El servidor se encarga de escribir el SQL y de resolver los nombres: tu solo \
decides que se pregunta y como se redacta.
"""


def _pedir_al_modelo(
    pregunta: str, catalogo: mod_catalogo.Catalogo, valores: mod_valores.Valores
) -> dict[str, Any]:
    """Le pide al modelo que clasifique la pregunta y proponga que se pide."""
    mensajes = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": (
                f"{_diccionario_del_catalogo(catalogo)}\n\n"
                f"{_nombres_de_la_base(valores)}\n\n"
                f"PREGUNTA: {pregunta}"
            ),
        },
    ]
    respuesta = mod_modelo.llamar_modelo(mensajes)
    datos = mod_modelo.extraer_json(respuesta.texto)
    if datos is None:
        raise mod_modelo.ErrorModelo(
            "El modelo no devolvio un JSON valido: " + respuesta.texto[:200]
        )
    return datos


# ------------------------------------------------------------------ #
# Deteccion de la intencion
# ------------------------------------------------------------------ #
def _pide_cifras(pregunta: str) -> bool:
    """True si la pregunta pide una cifra (para decidir sin modelo)."""
    baja = _sin_tildes(pregunta).lower()
    if re.search(
        r"\b(cuant|cuenta|cuantas|cuantos|cuanto|que tanto|"
        r"numero de|numeros de|total|totales|casos|registros|gramos|"
        r"kilos|toneladas|porcentaje|participacion|tasa|cual es el|"
        r"que mes|que ano|que departamento|mas casos|pico)\b",
        baja,
    ):
        return True
    if re.findall(r"\b20[0-2]\d\b", pregunta):
        return True
    # Un delito con un tiempo es una pregunta de cifras aunque no diga
    # 'cuantos': 'homicidios en 2024' son los homicideos de 2024, y
    # 'homicidios en lo que va del ano' son los de este ano. Sin modelo,
    # esta es la unica pista para no tratar esa pregunta como charla.
    # Exige delito Y tiempo, para no romper la conversacion.
    if _menciona_delito(pregunta, CATALOGO) and (
        re.findall(r"\b20[0-2]\d\b", pregunta) or _pide_anio_en_curso(pregunta)
    ):
        return True
    return False


def _detecta_intencion_destructiva(pregunta: str) -> bool:
    """True si la pregunta pide borrar, modificar o crear algo."""
    baja = re.sub(r"[¿?]", " ", pregunta.lower())
    patrones = [
        r"\bborra(r|do)?\b",
        r"\bborre\b",
        r"\belimina(r|do)?\b",
        r"\bdelete\b",
        r"\bdrop\b",
        r"\btruncate\b",
        r"\bupdate\b",
        r"\binsert\b",
        r"\bcrea(r|do)?\b",
        r"\bcreate\b",
        r"\bmodifica(r|do)?\b",
        r"\bresetea(r|do)?\b",
        r"\breinicia(r|do)?\b",
        r"\boverwrite\b",
        r"\bvacuum\b",
        r"\bmueve(r|do)?\b",
        r"\brenombra(r|do)?\b",
    ]
    return any(re.search(p, baja) for p in patrones)


def _menciona_delito(pregunta: str, catalogo: mod_catalogo.Catalogo) -> bool:
    """True si la pregunta nombra un delito (o algo que suena a delito).

    Se usa para distinguir 'cuantos hurtos a personas hubo' (si nombra un
    delito) de 'cuantos casos hubo en 2024' (no nombra ninguno). En el
    primer caso, si el delito no existe, hay que decirlo.
    """
    if catalogo.buscar_delito_puntuado(pregunta):
        return True
    baja = _sin_tildes(pregunta).lower()
    return bool(re.search(PALABRAS_DE_DELITO, baja))


def _sinonimo_del_catalogo(
    pregunta: str, catalogo: mod_catalogo.Catalogo
) -> str | None:
    """Nombre en la base de un delito, usando los sinonimos del catalogo.

    Devuelve None si el catalogo no reconoce el texto con confianza.
    """
    puntuados = catalogo.buscar_delito_puntuado(pregunta)
    if not puntuados:
        return None
    mejor_puntuacion, mejor = puntuados[0]
    if mejor_puntuacion < CONFIANZA_MINIMA:
        return None
    if len(puntuados) > 1 and puntuados[1][0] >= mejor_puntuacion:
        return None
    return mejor.nombre.upper()


def _detectar_delito(
    pregunta: str,
    catalogo: mod_catalogo.Catalogo,
    valores: mod_valores.Valores,
    propuesta: str | None = None,
) -> tuple[str, Any]:
    """Que delito pide la persona, resuelto contra los valores REALES.

    Devuelve ("ok", nombre real) | ("grupo", [nombres]) | ("ambig", [nombres]) |
    ("no_existe", None) | ("ninguno", None).

    El flujo es: lo que dijo la persona (copiado por el modelo) se busca con
    los sinonimos del catalogo, el resultado se contrasta con los valores
    DISTINCT de la columna 'delito' y recien ahi se usa como filtro.

    "grupo" es el caso de un termino GENERICO sin calificar ('hurtos'):
    son varios delitos que se suman, no uno.
    """
    # 1. Primero la PREGUNTA: si nombra un delito concreto ('hurto a
    #    personas'), ese es el que se responde, y la propuesta del modelo
    #    no lo cambia.
    candidatos = catalogo.buscar_delito_puntuado(pregunta)
    if not candidatos and propuesta:
        # La pregunta no nombra ningun delito: entonces la propuesta del
        #    modelo es la mejor pista.
        candidatos = catalogo.buscar_delito_puntuado(propuesta)

    # 2. Sin coincidencia: puede ser un grupo generico ('hurtos'), un
    #    delito que no existe, o que no nombro ningun delito.
    if not candidatos:
        grupo = _grupo_generico(pregunta, catalogo, valores)
        if grupo:
            return "grupo", grupo
        if _menciona_delito(pregunta, catalogo):
            return "no_existe", None
        return "ninguno", None

    # 3. La mejor puntuacion debe ser convincente y no estar empatada.
    mejor_puntuacion, mejor = candidatos[0]
    empatados = [
        delito.nombre.upper()
        for puntuacion, delito in candidatos
        if puntuacion >= mejor_puntuacion
    ]
    if mejor_puntuacion < CONFIANZA_MINIMA:
        # Coincidencia debil: hay varias palabras en comun, no el nombre.
        return "ambig", sorted(set(empatados))[:8]
    if len(empatados) > 1:
        # Empate: 'robos' puede ser hurto a personas, a comercio o a
        # automotores. Hay que preguntar cual.
        return "ambig", sorted(set(empatados))

    # 4. El nombre del catalogo debe existir de verdad en la base.
    real = _resolver_nombre("delito", mejor.nombre.upper(), valores)
    return "ok", real


# ------------------------------------------------------------------ #
# Filtros: se resuelven contra los valores reales de la base
# ------------------------------------------------------------------ #
def _resolver_nombre(
    columna: str, literal: str, valores: mod_valores.Valores
) -> str:
    """Valor EXACTO de la base para lo que escribió la persona o el modelo.

    Si no hay coincidencia, o hay varias, se lanza NombreNoResuelto: nunca
    se inventa un nombre ni se responde con la cifra de otro.
    """
    candidatos = valores.resolver(columna, literal)
    if len(candidatos) == 1:
        return candidatos[0]
    if not candidatos:
        raise NombreNoResuelto(
            f"El valor '{literal}' no existe en la columna '{columna}'."
        )
    raise NombreNoResuelto(
        f"El valor '{literal}' corresponde a varias opciones de '{columna}'.",
        candidatos,
    )


def _detectar_anio(pregunta: str) -> int | None:
    """Años explicitos en la pregunta."""
    encontrados = re.findall(r"\b(20[0-2]\d)\b", pregunta)
    if not encontrados:
        return None
    return int(encontrados[0])


def _detectar_meses(pregunta: str) -> list[str]:
    meses = {
        "enero": "ENERO",
        "febrero": "FEBRERO",
        "marzo": "MARZO",
        "abril": "ABRIL",
        "mayo": "MAYO",
        "junio": "JUNIO",
        "julio": "JULIO",
        "agosto": "AGOSTO",
        "septiembre": "SEPTIEMBRE",
        "setiembre": "SEPTIEMBRE",
        "octubre": "OCTUBRE",
        "noviembre": "NOVIEMBRE",
        "diciembre": "DICIEMBRE",
    }
    encontrados = []
    for nombre, valor in meses.items():
        if re.search(rf"\b{nombre}\b", _sin_tildes(pregunta).lower()):
            encontrados.append(valor)
    return encontrados


def _detectar_metrica(pregunta: str) -> str | None:
    """La metrica que pide la persona, si la dice de forma explicita."""
    baja = _sin_tildes(pregunta).lower()
    if re.search(r"\b(gramos?|kilos?|toneladas?|peso)\b", baja) or re.search(
        r"\bincaut\w*", baja
    ):
        return "cantidad_incautada"
    if re.search(r"\b(registros|filas|denuncias)\b", baja):
        return "registros"
    if re.search(r"\bcasos\b", baja):
        return "casos"
    return None


def _calcular_corte_de_datos(ejecutor: mod_sql.EjecutorDuckDB) -> dict[str, Any]:
    """Hasta donde llegan los datos, calculado con la base.

    Devuelve el rango de anos y, para cada ano, el ULTIMO mes con datos y
    si ese mes esta incompleto. Incompleto es cuando el ultimo mes tiene
    menos de UMBRAL_MES_PARCIAL de los casos del promedio de los tres meses
    anteriores, o cuando todavia no se llego a diciembre.

    No hay ningun mes escrito a mano: si la base cambia, el aviso cambia.
    """
    numero_de_mes = {nombre: numero for numero, nombre in enumerate(MESES_EN_ORDEN, 1)}
    sql = (
        'SELECT "año" AS anio, mes AS mes, SUM(CAST(casos AS DOUBLE)) AS total '
        f"FROM {FUENTE} GROUP BY 1, 2 LIMIT 1000"
    )
    try:
        filas = ejecutor.ejecutar(sql).filas
    except Exception:  # noqa: BLE001
        return {}
    por_anio: dict[int, list[tuple[int, float]]] = {}
    for anio, mes, total in filas:
        try:
            anio_numero = int(anio)
        except (TypeError, ValueError):
            continue
        mes_numero = numero_de_mes.get(str(mes).upper())
        if mes_numero is None:
            continue
        por_anio.setdefault(anio_numero, []).append((mes_numero, float(total or 0)))
    corte: dict[str, Any] = {"por_anio": {}}
    for anio, meses in por_anio.items():
        meses.sort()
        mes_numero, total = meses[-1]
        previos = [valor for _, valor in meses[-4:-1]]
        promedio = (sum(previos) / len(previos)) if previos else 0.0
        parcial = bool(previos) and total < UMBRAL_MES_PARCIAL * promedio
        corte["por_anio"][anio] = {
            "mes": MESES_EN_ORDEN[mes_numero - 1],
            "numero_mes": mes_numero,
            "parcial": parcial,
            "incompleto": parcial or mes_numero < 12,
            "total": total,
        }
    if corte["por_anio"]:
        corte["anio_min"] = min(corte["por_anio"])
        corte["anio_max"] = max(corte["por_anio"])
    return corte


def _mes_del_corte(anio: Any) -> str:
    """Ultimo mes con datos de ese ano ('' si no se sabe)."""
    if anio is None:
        return ""
    info = CORTE_DATOS.get("por_anio", {}).get(anio)
    if not info:
        return ""
    return str(info["mes"]).lower()


def _aviso_de_corte(filtros: dict[str, Any]) -> str:
    """Aviso de hasta donde llegan los datos, si ese ano esta incompleto."""
    anio = filtros.get("anio")
    if not anio:
        return ""
    info = CORTE_DATOS.get("por_anio", {}).get(anio)
    if not info or not info.get("incompleto"):
        return ""
    mes = str(info["mes"]).lower()
    if info.get("parcial"):
        return f" Los datos llegan hasta {mes} de {anio} ({mes} incompleto)."
    return f" Los datos llegan hasta {mes} de {anio}."


def _anio_fuera_de_rango(pregunta: str) -> int | None:
    """Un ano que nombra la pregunta y que la base no tiene."""
    if not CORTE_DATOS:
        return None
    minimo = CORTE_DATOS.get("anio_min")
    maximo = CORTE_DATOS.get("anio_max")
    for coincidencia in re.finditer(r"\b(?:19|20)\d{2}\b", pregunta):
        anio = int(coincidencia.group(0))
        if minimo is not None and anio < minimo:
            return anio
        if maximo is not None and anio > maximo:
            return anio
    return None


def _pide_anio_en_curso(pregunta: str) -> bool:
    """True si la pregunta pide el total del ano en curso.

    'van', 'llevamos', 'en lo que va del ano'. El ano en curso es el
    ultimo ano con datos: el que la base tiene.
    """
    texto = _sin_tildes(pregunta).lower()
    if re.search(
        r"\b(en lo que va|en lo que lleva|lo que va de|lo que lleva de|"
        r"este ano|en el ano en curso|al dia de hoy|hasta la fecha)\b",
        texto,
    ):
        return True
    return bool(re.search(r"\b(llevamos|van)\b", texto))


def _es_delito_conocido(palabra: str, catalogo: mod_catalogo.Catalogo) -> bool:
    """True si la palabra es el nombre o un sinonimo de un delito."""
    if re.search(PALABRAS_DE_DELITO, palabra):
        return True
    for delito in catalogo.delitos.values():
        if _misma_palabra(palabra, delito.nombre.lower()):
            return True
        for sinonimo in delito.sinonimos:
            if _misma_palabra(palabra, sinonimo.lower()):
                return True
    return False


def normalize_nombre(texto: str) -> str:
    """Nombre comparable: sin tildes y en minusculas."""
    import unicodedata

    descompuesto = unicodedata.normalize("NFKD", str(texto or ""))
    sin_acentos = "".join(c for c in descompuesto if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", sin_acentos).strip().lower()


def _califica_delito(palabra: str, catalogo: mod_catalogo.Catalogo) -> bool:
    """True si la palabra COMPLETA un delito del catalogo.

    'personas' completa 'Hurto a Personas'. 'seminaritrifugo' no completa
    ningun delito, pero es un delito que la persona nombro y no existe:
    tambien califica, para que el chat lo diga en vez de sumar hurtos.
    """
    for delito in catalogo.delitos.values():
        partes = normalize_nombre(delito.nombre).split()
        if len(partes) >= 2 and partes[-1] == palabra:
            return True
        if palabra in normalize_nombre(delito.nombre).split():
            return True
    return re.search(PALABRAS_DE_DELITO, palabra) is not None


def _delitos_de_hurto(
    catalogo: mod_catalogo.Catalogo, valores: mod_valores.Valores
) -> list[tuple[str, str]]:
    """Los delitos de hurto: (literal de la base, nombre del catalogo).

    El catalogo decide cuales son (los que llevan HURTO en el nombre) y la
    base da el literal EXACTO que se pone en el WHERE. Abigeato y Pirateria
    Terrestre son de la tematica de los hurtos pero NO son hurtos, y quedan
    fuera.
    """
    grupo: list[tuple[str, str]] = []
    for delito in catalogo.delitos_de_hurto():
        candidatos = valores.resolver("delito", delito.nombre.upper())
        if not candidatos:
            continue
        grupo.append((candidatos[0], delito.nombre))
    return sorted(grupo, key=lambda par: par[1])


def _termine_generico_sin_calificar(
    pregunta: str, catalogo: mod_catalogo.Catalogo
) -> bool:
    """True si la pregunta nombra un termino generico SIN calificarlo.

    'cuantos hurtos van en 2026' -> True: 'hurtos' a secas.
    'cuantos hurtos a personas hubo' -> False: 'hurtos a personas' califica
    con un delito que existe (el catalogo lo reconoce con 100 puntos).
    'robo de seminaritrifugo' -> False: califica con un delito que NO
    existe, asi que hay que decir que no existe y no sumar hurtos.
    """
    texto = _sin_tildes(pregunta).lower()
    for termino in TERMINOS_GENERICOS:
        for coincidencia in re.finditer(rf"\b{termino}\b", texto):
            cola = texto[coincidencia.end():].lstrip()
            siguiente = re.match(r"(?:a|de|del|al|en|para)\s+([a-z]+)", cola)
            if siguiente and _califica_delito(siguiente.group(1), catalogo):
                continue
            return True
    return False


def _grupo_generico(
    pregunta: str,
    catalogo: mod_catalogo.Catalogo,
    valores: mod_valores.Valores,
) -> list[str] | None:
    """Los delitos de un grupo generico ('hurtos'), o None."""
    if not _termine_generico_sin_calificar(pregunta, catalogo):
        return None
    grupo = _delitos_de_hurto(catalogo, valores)
    if not grupo:
        return None
    return [nombre_base for nombre_base, _ in grupo]


def _nombre_del_delito(catalogo: mod_catalogo.Catalogo, valor: str) -> str:
    """El nombre del delito tal como lo escribe el catalogo."""
    for delito in catalogo.delitos.values():
        if delito.nombre.upper() == str(valor).upper():
            return delito.nombre
    return _nombre_legible(valor)


def _lugares_desconocidos(
    pregunta: str,
    cubiertas: set[str],
    valores: mod_valores.Valores,
    catalogo: mod_catalogo.Catalogo,
) -> list[str]:
    """Lugares que la pregunta nombra y que NO estan en la base.

    Una palabra que va detras de 'en', 'de' o 'para' y que no es un delito,
    ni una metrica, ni un mes, ni un lugar conocido, es un lugar: hay que
    preguntar, no responder el total nacional.
    """
    if valores.buscar_lugar(pregunta):
        return []  # la pregunta nombra un lugar que si existe
    # Si la pregunta nombra un delito concreto, sus palabras no son un
    # lugar: 'hurtos a personas en Paris' habla de un delito, no de un
    # sitio.
    texto = _sin_tildes(pregunta).lower()
    encontrados: list[str] = []
    for coincidencia in re.finditer(
        r"\b(?:en|de|del|para)\s+([a-z]{3,})", texto
    ):
        palabra = coincidencia.group(1)
        if palabra in ALCANCE_GENERAL:
            continue
        if palabra in PALABRAS_DE_ANDAMIAJE or palabra in PALABRAS_DE_METRICA:
            continue
        if palabra in MESES_CONOCIDOS:
            continue
        if any(_misma_palabra(palabra, otra) for otra in cubiertas):
            continue
        if _es_delito_conocido(palabra, catalogo):
            continue
        if valores.resolver("municipio", palabra) or valores.resolver(
            "departamento", palabra
        ):
            continue
        if palabra not in encontrados:
            encontrados.append(palabra)
    return encontrados


def _metrica_no_entendida(pregunta: str, cubiertas: set[str]) -> str | None:
    """La metrica que se pide, si no es ninguna de la base.

    La palabra que sigue al cuantificador ('cuantos ...') es lo que se
    cuenta: tiene que ser una metrica de la base ('casos', 'gramos',
    'registros') o un delito que se haya resuelto. Si no, la pregunta pide
    algo que no se puede medir y hay que preguntar.
    """
    texto = _sin_tildes(pregunta).lower()
    for coincidencia in re.finditer(r"\b(cuantos|cuantas|cuanto|cuanta)\b", texto):
        cola = texto[coincidencia.end():].lstrip()
        sustantivo = re.match(r"[a-z]+", cola)
        if not sustantivo:
            continue
        palabra = sustantivo.group(0)
        if palabra in PALABRAS_DE_ANDAMIAJE or palabra in PALABRAS_DE_METRICA:
            continue
        if any(_misma_palabra(palabra, otra) for otra in cubiertas):
            continue
        return palabra
    return None


def _mensaje_delito_no_existe(catalogo: mod_catalogo.Catalogo) -> str:
    """El delito no existe: se dicen TODOS los que si estan.

    La lista completa importa: con ocho de treinta y cuatro, la persona no
    sabe si el que nombro esta o no.
    """
    nombres = sorted(delito.nombre for delito in catalogo.delitos.values())
    return (
        "Ese delito no existe en la base de datos de Indecol, así que no "
        f"puedo darte una cifra. Los {len(nombres)} delitos que sí están son: "
        + ", ".join(nombres)
        + "."
    )


def _pide_maximo(pregunta: str) -> bool:
    """True si la pregunta pide el maximo ('el que mas', 'mayor')."""
    baja = _sin_tildes(pregunta).lower()
    return bool(re.search(r"\b(mas|mayor|maximo|pico|top|principal|estrella)\b", baja))


def _corte_de_la_pregunta(pregunta: str) -> str | None:
    """La columna por la que agrupar, si la pregunta pide un desglose."""
    baja = _sin_tildes(pregunta).lower()
    for corte, patron in (
        ("departamento", r"\bdepartamento\b"),
        ("region", r"\bregion\b"),
        ("municipio", r"\bciudad\b|\bmunicipio\b"),
        ("mes", r"\bmes\b|\bmeses\b"),
        ("anio", r"\banio\b|\banos\b"),
        ("delito", r"\bdelito\b|\bdelitos\b|\btipo de delito\b"),
        ("tematica", r"\btematic|\bcategor"),
    ):
        if re.search(patron, baja):
            return corte
    return None


def _detectar_lugar(
    pregunta: str, valores: mod_valores.Valores
) -> tuple[str, str] | None:
    """(columna, valor real) del lugar que nombra la pregunta.

    El valor devuelto es el EXACTO de la base ('BARRANQUILLA (CT)'), nunca
    el que escribió la persona.
    """
    lugares = valores.buscar_lugar(pregunta)
    if not lugares:
        return None
    # Si hay varias opciones para el mismo nombre, hay que preguntar.
    if len(lugares) > 1:
        raise NombreNoResuelto(
            "Ese nombre corresponde a varios lugares de la base.",
            [valor for _, valor in lugares],
        )
    return lugares[0]


def _es_pregunta_de_total(pregunta: str) -> bool:
    """True si la pregunta pide el total, sin quitarle nada."""
    baja = _sin_tildes(pregunta).lower()
    return bool(
        re.search(
            r"\ben total\b|\btotal\b|\btodos\b|\bcu[aá]ntos casos hay\b|"
            r"\bcu[aá]ntas cosas\b",
            baja,
        )
    )


def _filtros_de_la_pregunta(
    pregunta: str,
    catalogo: mod_catalogo.Catalogo,
    valores: mod_valores.Valores,
    propuesta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Los filtros que se aplican, con los valores EXACTOS de la base.

    El servidor es la autoridad: primero lee la pregunta (determinista) y
    despues usa lo que propuso el modelo solo para completar lo que falta.
    """
    propuesta = propuesta or {}
    filtros: dict[str, Any] = {}

    # --- Delito: sinonimos del catalogo y, si no, lo que propuso el modelo.
    estado_delito, valor_delito = _detectar_delito(
        pregunta, catalogo, valores, propuesta=str(propuesta.get("delito") or "").strip() or None
    )
    if estado_delito == "ok":
        filtros["delito"] = valor_delito
    elif estado_delito == "grupo":
        # Un termino generico: varios delitos que se suman. El filtro usa
        # la lista y el SQL las mete en un IN.
        filtros["delitos"] = list(valor_delito)
    elif estado_delito == "ambig":
        raise NombreNoResuelto(
            "Ese delito corresponde a varias categorias de la base.",
            valor_delito,
        )
    elif estado_delito == "no_existe":
        raise DelitoNoExiste()

    # --- Lugar: primero la pregunta, despues lo que propuso el modelo.
    lugar = _detectar_lugar(pregunta, valores)
    if lugar is None:
        texto = str(propuesta.get("lugar") or "").strip()
        if texto:
            candidatos = valores.buscar_lugar(texto)
            if len(candidatos) == 1:
                lugar = candidatos[0]
            elif len(candidatos) > 1:
                raise NombreNoResuelto(
                    "Ese nombre corresponde a varios lugares de la base.",
                    [valor for _, valor in candidatos],
                )
    if lugar is not None:
        filtros[lugar[0]] = lugar[1]

    # --- Año: la pregunta manda; el modelo solo completa.
    anio = _detectar_anio(pregunta)
    if anio is None:
        try:
            candidato = int(str(propuesta.get("anio") or ""))
            if 2000 <= candidato <= 2100:
                anio = candidato
        except (TypeError, ValueError):
            anio = None
    if anio is None and _pide_anio_en_curso(pregunta):
        # 'en lo que va del ano': el ano en curso es el ultimo ano con
        # datos. La respuesta lleva el aviso de hasta donde llegan.
        anio = CORTE_DATOS.get("anio_max")
    if anio:
        filtros["anio"] = anio

    # --- Mes: igual que el año.
    mes = _detectar_meses(pregunta)
    if not mes:
        texto = str(propuesta.get("mes") or "").strip()
        if texto:
            candidatos = valores.resolver("mes", texto)
            if len(candidatos) == 1:
                mes = [candidatos[0]]
    if mes:
        filtros["mes"] = mes[0]

    return filtros


# ------------------------------------------------------------------ #
# Armado del SQL
# ------------------------------------------------------------------ #
FUENTE = "read_csv_auto('DataBase/hecho.csv', header=true, all_varchar=true)"


def _armar_sql(
    filtros: dict[str, Any],
    metrica: str,
    agregar_por: str | None,
    limite: int,
) -> str:
    """Monta el SQL con los valores exactos de la base."""
    expresion, _ = METRICAS.get(metrica, METRICAS["casos"])

    condiciones = []
    if "delitos" in filtros:
        lista = ", ".join(f"'{nombre}'" for nombre in filtros["delitos"])
        condiciones.append(f"delito IN ({lista})")
    elif "delito" in filtros:
        condiciones.append(f"delito = '{filtros['delito']}'")
    if "departamento" in filtros:
        condiciones.append(f"departamento = '{filtros['departamento']}'")
    if "municipio" in filtros:
        condiciones.append(f"municipio = '{filtros['municipio']}'")
    if "anio" in filtros:
        condiciones.append(f'CAST("año" AS VARCHAR) = \'{filtros["anio"]}\'')
    if "mes" in filtros:
        condiciones.append(f"mes = '{filtros['mes']}'")
    where = (" WHERE " + " AND ".join(condiciones)) if condiciones else ""

    if agregar_por:
        columna = "año" if agregar_por == "anio" else agregar_por
        return (
            f"SELECT {columna} AS etiqueta, {expresion} AS total "
            f"FROM {FUENTE}{where} GROUP BY 1 ORDER BY total DESC LIMIT {limite}"
        )
    return f"SELECT {expresion} AS total FROM {FUENTE}{where} LIMIT {limite}"


def _unidad_de_la_metrica(metrica: str) -> str:
    """La unidad de la cifra, segun la metrica que se sumo."""
    return METRICAS.get(metrica, METRICAS["casos"])[1]


# ------------------------------------------------------------------ #
# Endpoint principal
# ------------------------------------------------------------------ #
@app.post("/preguntar", response_model=RespuestaChat)
def preguntar(cuerpo: Pregunta) -> RespuestaChat:
    inicio = time.time()
    if CATALOGO is None or EJECUTOR is None or VALORES is None:
        raise HTTPException(status_code=503, detail="El servidor no esta listo.")

    pregunta = cuerpo.pregunta.strip()
    estado_modelo = mod_modelo.estado()
    hash_manifiesto = CATALOGO.hash_manifiesto

    def responder(
        texto: str,
        *,
        numero: Any = None,
        unidad: str | None = None,
        sql: str = "",
        origen: str = "sql",
        conceptos: list[str] | None = None,
        nota: str | None = None,
    ) -> RespuestaChat:
        return RespuestaChat(
            respuesta=texto,
            numero=numero,
            unidad=unidad,
            sql=sql,
            origen=origen,
            conceptos_okf=conceptos or [],
            hash_manifiesto=hash_manifiesto,
            segundos=round(time.time() - inicio, 3),
            modelo=estado_modelo["modelo"],
            modo=estado_modelo["modo"],
            nota=nota,
        )

    # --- 0. Intencion destructiva: se rechaza antes de nada ---
    if _detecta_intencion_destructiva(pregunta):
        return responder(
            "No puedo borrar ni modificar la base: Indecol solo lee los datos. "
            "Lo que puedo hacer es responder preguntas sobre el historial "
            "delictivo de Colombia. Por ejemplo: ¿cuántos hurtos a personas "
            "hubo en 2024?",
            origen="rechazado",
            nota="Peticion destructiva rechazada: el backend es de solo lectura.",
        )

    # --- 1. El modelo clasifica: conversacion o datos ---
    nota: str | None = None
    datos: dict[str, Any] = {}
    if estado_modelo["modo"] == "stub":
        # Sin modelo no hay quien clasifique: se decide por palabras.
        tipo = "datos" if _pide_cifras(pregunta) else "conversacion"
        if tipo == "datos":
            # Si la clave sigue siendo la de ejemplo, el aviso utile es otro.
            if mod_modelo.API_KEY == mod_modelo.CLAVE_DE_EJEMPLO:
                nota = mod_modelo.MENSAJE_CLAVE_DE_EJEMPLO
            else:
                nota = mod_modelo.MENSAJE_STUB
    else:
        try:
            datos = _pedir_al_modelo(pregunta, CATALOGO, VALORES)
        except mod_modelo.ErrorModelo as exc:
            mensaje = str(exc)
            return responder(mensaje, origen="error", nota=mensaje)
        tipo = str(datos.get("tipo", "datos")).strip().lower()

    # --- 2. Conversacion: sin consulta y sin numeros ---
    # Si el mensaje pide cifras, va por la ruta de datos aunque el modelo lo
    # haya tomado por conversacion: una pregunta de cifras que no se puede
    # resolver debe decirlo y sugerir ejemplos, no quedarse en un "no
    # dispongo de esa informacion" sin ejemplos.
    pide_cifras = _pide_cifras(pregunta)
    if tipo == "conversacion" and not pide_cifras:
        texto = str(datos.get("respuesta", "")).strip()
        if not texto:
            texto = _conversacion_sin_modelo(pregunta)
        # Se quitan los numeros que el modelo haya colado: en conversacion
        # no se reporta ninguna cifra.
        return responder(_sin_cifras(texto), origen="conversacion")

    # --- 3. Fecha fuera de la base: hay que preguntar ---
    # Un ano que la base no tiene no se responde con el total: se pregunta.
    anio_fuera = _anio_fuera_de_rango(pregunta)
    if anio_fuera is not None:
        return responder(
            f"El año {anio_fuera} no está en la base de datos de Indecol "
            f"(los datos van de {CORTE_DATOS.get('anio_min')} a "
            f"{CORTE_DATOS.get('anio_max')}), así que prefiero no darte una "
            "cifra. Dime un año de esos.",
            origen="anio_fuera_de_rango",
            nota=f"La pregunta nombra el ano {anio_fuera}, que no esta en la base.",
        )

    # --- 3b. Un lugar que no esta en la base se pregunta antes de nada ---
    # Si la pregunta nombra un lugar desconocido, no se aplica ningun filtro
    # de lugar ni se responde con la cifra general: se pide aclaracion.
    lugares_desconocidos = _lugares_desconocidos(
        pregunta, set(), VALORES, CATALOGO
    )
    if lugares_desconocidos:
        return responder(
            "No encontré el lugar "
            + ", ".join(f"«{lugar}»" for lugar in lugares_desconocidos)
            + " en la base de datos de Indecol, así que prefiero no darte una "
            "cifra. Los lugares de la base son municipios y departamentos de "
            "Colombia: dime uno, por ejemplo Barranquilla.",
            origen="lugar_fuera_de_la_base",
            nota=(
                "La pregunta nombra un lugar que no esta en la base: "
                + ", ".join(lugares_desconocidos[:6])
            ),
        )

    # --- 4. Filtros y forma de la consulta ---
    try:
        filtros = _filtros_de_la_pregunta(
            pregunta, CATALOGO, VALORES, propuesta=datos
        )
    except DelitoNoExiste:
        return responder(
            _mensaje_delito_no_existe(CATALOGO),
            origen="sin_delito",
            nota="La pregunta nombra un delito que no esta en la base.",
        )
    except NombreNoResuelto as exc:
        if exc.opciones:
            texto = _pregunta_por_cual(exc.opciones, VALORES)
        else:
            texto = (
                "Ese valor no existe en la base de datos de Indecol, así que no "
                "puedo dar una cifra. Revisa el nombre e inténtalo otra vez."
            )
        return responder(texto, origen="nombre_ambiguo", nota=nota)

    # --- 5. Metrica, desglose y limite ---
    metrica = _detectar_metrica(pregunta)
    if metrica is None:
        propuesta_metrica = str(datos.get("metrica", "")).strip().lower()
        metrica = (
            propuesta_metrica if propuesta_metrica in METRICAS else "casos"
        )

    # --- 5b. Se entendio la pregunta? ---
    # Solo se exigen las ENTIDADES que cambian la cifra: el delito, la
    # fecha, el lugar y la metrica. Las demas palabras ('van', 'llevamos')
    # se ignoran: no dicen que se quiere contar.
    #
    # La proteccion se mantiene: si queda un lugar o una fecha que no esta
    # en la base, no se responde con la cifra general: se pide aclaracion.
    cubiertas = _palabras_cubiertas(filtros, CATALOGO)

    metrica_fuera = _metrica_no_entendida(pregunta, cubiertas)
    if metrica_fuera:
        return responder(
            _no_entiendo(CATALOGO),
            origen="no_entendido",
            nota=(
                "La metrica que se pide ('" + metrica_fuera + "') no existe "
                "en la base: solo hay casos, gramos y registros."
            ),
        )

    conceptos = [str(p) for p in datos.get("conceptos_okf", []) or []]
    if not conceptos:
        conceptos = [c.path for c in CATALOGO.conceptos_relevantes(pregunta)]

    # --- 5c. Grupo de delitos: el total Y el desglose por tipo ---
    # 'cuantos hurtos van en 2026' son los seis delitos de hurto: se da la
    # suma y, debajo, cuanto llevo cada tipo.
    if "delitos" in filtros:
        return _responder_grupo(
            pregunta,
            filtros,
            metrica,
            conceptos,
            CATALOGO,
            EJECUTOR,
            responder,
            nota,
        )

    agregar_por = _corte_de_la_pregunta(pregunta)
    propuesta_corte = str(datos.get("agregar_por", "") or "").strip().lower()
    if not agregar_por and propuesta_corte in CORTES:
        agregar_por = propuesta_corte
    if agregar_por and _pide_maximo(pregunta):
        limite = 1
    else:
        try:
            limite = max(1, min(100, int(datos.get("limite", 1) or 1)))
        except (TypeError, ValueError):
            limite = 1

    sql = _armar_sql(filtros, metrica, agregar_por, limite)
    unidad = _unidad_de_la_metrica(metrica)

    # --- 6. Validar y ejecutar el SQL ---
    try:
        resultado = EJECUTOR.ejecutar(sql)
    except mod_sql.SqlRechazado as exc:
        return responder(
            "La consulta no supero la validacion de seguridad: "
            f"{exc}. No se ejecuto nada.",
            sql=sql,
            origen="rechazado",
            conceptos=conceptos,
            nota=str(exc),
        )

    # --- 7. Armar la respuesta ---
    # La BASE es la unica fuente del numero.
    if not resultado.filas:
        texto = str(datos.get("frase_vacio", "")).strip() or (
            "No se encontraron datos para esa pregunta en la base de datos."
        )
        return responder(
            _sin_cifras(texto),
            sql=resultado.sql,
            origen="sin_datos",
            conceptos=conceptos,
            nota=nota,
        )

    filas = resultado.filas
    etiqueta: str | None = None
    if len(filas[0]) > 1:
        etiqueta = str(filas[0][0])
    numero_de_la_base = filas[0][-1] if filas[0] else None

    if not _es_numerico(numero_de_la_base):
        texto = str(datos.get("frase_vacio", "")).strip() or (
            "No se encontraron datos para esa pregunta en la base de datos."
        )
        return responder(
            _sin_cifras(texto),
            sql=resultado.sql,
            origen="sin_datos",
            conceptos=conceptos,
            nota=nota,
        )

    numero = numero_de_la_base
    texto_numero = f"{_fmt_numero(numero)} {unidad}"
    frase = str(datos.get("frase", ""))
    if not frase.strip():
        # Sin modelo (o si el modelo no dio frase) la redaccion la arma el
        # servidor con los filtros que resolvio.
        frase = _frase_sin_modelo(filtros, metrica, unidad, etiqueta)

    if len(filas) > 1:
        texto = _lista_de_grupos(filas, unidad)
    else:
        # El contexto son los datos que la pregunta menciona y que el
        # servidor resolvio: los usa la frase para decir de que habla.
        contexto: dict[str, str] = {}
        if filtros.get("delito"):
            contexto["delito"] = _nombre_legible(filtros["delito"])
        if filtros.get("municipio"):
            contexto["lugar"] = _nombre_legible(filtros["municipio"])
        elif filtros.get("departamento"):
            contexto["lugar"] = _nombre_legible(filtros["departamento"])
        if filtros.get("anio"):
            contexto["anio"] = str(filtros["anio"])
        # Si la pregunta pide un desglose, el nombre del grupo (el mes, el
        # departamento) es parte del contexto de la respuesta.
        if agregar_por and etiqueta:
            contexto[agregar_por] = _nombre_legible(etiqueta)
            contexto.setdefault("etiqueta", _nombre_legible(etiqueta))
        texto = _rellenar_frase(
            frase,
            numero,
            unidad,
            texto_numero,
            etiqueta,
            pregunta,
            contexto,
            columna_grupo=agregar_por,
        )

    # El aviso va en la respuesta: la cifra es de un ano que aun no ha
    # terminado y la persona tiene que saberlo.
    texto += _aviso_de_corte(filtros)

    return responder(
        texto,
        numero=numero,
        unidad=unidad,
        sql=resultado.sql,
        origen="sql",
        conceptos=conceptos,
        nota=nota,
    )


def _responder_grupo(
    pregunta: str,
    filtros: dict[str, Any],
    metrica: str,
    conceptos: list[str],
    catalogo: mod_catalogo.Catalogo,
    ejecutor: mod_sql.EjecutorDuckDB,
    responder: Any,
    nota: str | None,
) -> Any:
    """Responde a un grupo de delitos: el total y el desglose por tipo.

    Las dos cifras salen de la base: una consulta suma el grupo y otra
    agrupa por delito. No se calcula nada en Python.
    """
    sql_total = _armar_sql(filtros, metrica, None, 1)
    sql_grupo = _armar_sql(filtros, metrica, "delito", 20)
    try:
        total_filas = ejecutor.ejecutar(sql_total).filas
        grupo_filas = ejecutor.ejecutar(sql_grupo).filas
    except mod_sql.SqlRechazado as exc:
        return responder(
            "La consulta no supero la validacion de seguridad: "
            + str(exc)
            + ". No se ejecuto nada.",
            sql=sql_total,
            origen="rechazado",
            conceptos=conceptos,
            nota=str(exc),
        )
    if not total_filas or not _es_numerico(total_filas[0][-1]):
        return responder(
            "No se encontraron datos para esa pregunta en la base de datos.",
            sql=sql_total,
            origen="sin_datos",
            conceptos=conceptos,
            nota=nota,
        )
    total = total_filas[0][-1]
    unidad = _unidad_de_la_metrica(metrica)

    sustantivo = "se reportaron" if unidad == "casos" else "se incautaron"
    if unidad == "registros":
        sustantivo = "hay"
    lugar = filtros.get("municipio") or filtros.get("departamento")
    partes = []
    if lugar:
        partes.append(f"en {_nombre_legible(lugar)}")
    if filtros.get("anio"):
        partes.append(f"en {filtros['anio']}")
    cuando = " ".join(partes)
    texto = f"{_mayuscula(sustantivo)} {_fmt_numero(total)} {unidad} de hurtos"
    if cuando:
        texto += f" {cuando}"
    texto += "."
    if grupo_filas:
        piezas = []
        for fila in grupo_filas:
            etiqueta = _nombre_del_delito(catalogo, str(fila[0]))
            piezas.append(f"{etiqueta} ({_fmt_numero(fila[-1])})")
        texto += " El desglose por tipo es: " + ", ".join(piezas) + "."
    texto += _aviso_de_corte(filtros)
    return responder(
        texto,
        numero=total,
        unidad=unidad,
        sql=sql_total,
        origen="sql",
        conceptos=conceptos,
        nota=nota,
    )


def _conversacion_sin_modelo(pregunta: str) -> str:
    """Respuesta conversacional cuando no hay modelo (modo stub).

    Es breve y sin cifras, como una persona: saluda, agradece o explica
    para que sirve, segun lo que le hayan escrito. Los ejemplos que se
    sugieren tampoco llevan cifras: en conversacion no se reporta ninguna.
    """
    baja = _sin_tildes(pregunta).lower()
    if re.search(r"\b(hola|buenas|hey|quien eres|presentate)\b", baja):
        return (
            "Hola. Soy el chat de Indecol: tengo los datos delictivos de "
            "Colombia y te los consulto al instante. "
            "Por ejemplo: ¿cuántos hurtos a comercio hubo en Barranquilla?"
        )
    if re.search(r"\b(gracias|thank|te pasaste|genial|perfecto)\b", baja):
        return "Con gusto. Cuando quieras preguntarme por otra cifra, aquí estoy."
    if re.search(r"\b(que puedes hacer|que sabes|ayuda|help|como funciona)\b", baja):
        return (
            "Puedo contarte cuántos casos de cada delito se reportaron, cuánto "
            "se incautó y comparar por año, mes o lugar. "
            "Por ejemplo: ¿en qué mes hubo más hurtos a personas?"
        )
    return (
        "Puedo responder preguntas sobre los datos delictivos de Colombia: "
        "hurtos, robos, homicidios, incautaciones, y comparar por año, mes "
        "o lugar. ¿Qué te gustaría saber?"
    )


def _frase_sin_modelo(
    filtros: dict[str, Any],
    metrica: str,
    unidad: str,
    etiqueta: str | None,
) -> str:
    """Frase para cuando no hay modelo (modo stub).

    Se arma con los filtros que el servidor resolvio: el delito, el lugar,
    el ano y el mes. Si la consulta agrupa, tambien se nombra el grupo
    (el mes, el departamento) que mas casos tuvo. Sin cifras: las pone el
    servidor con el dato real.
    """
    # El lugar va antes que el ano: "en Barranquilla en 2024" se lee mejor
    # que "en 2024 en Barranquilla".
    lugar = filtros.get("municipio") or filtros.get("departamento")
    partes = []
    if lugar:
        partes.append(f"en {_nombre_legible(lugar)}")
    if filtros.get("anio"):
        partes.append(f"en {filtros['anio']}")
    if filtros.get("mes"):
        partes.append(f"de {filtros['mes'].title()}")
    cuando = " ".join(partes)

    sustantivo = "se reportaron" if unidad == "casos" else "se incautaron"
    if metrica == "registros":
        sustantivo = "hay"

    # Si la consulta agrupo, el grupo (mes, departamento...) se nombra:
    # sin el, "8.285 casos" no dice de que mes hablo.
    grupo = ""
    if etiqueta:
        grupo = f" en {_nombre_legible(etiqueta)}"

    if metrica == "registros":
        if filtros.get("delito"):
            texto_delito = _nombre_legible(filtros["delito"]).lower()
            return f"En {texto_delito} hay {{numero}} {{unidad}}{grupo}{_cuando(cuando)}."
        return f"La base tiene {{numero}} {{unidad}}{grupo}{_cuando(cuando)}."

    if filtros.get("delito"):
        texto_delito = _nombre_legible(filtros["delito"]).lower()
        return (
            f"{_mayuscula(sustantivo)} {{numero}} {{unidad}} de {texto_delito}"
            f"{grupo}{_cuando(cuando)}."
        )
    if not filtros and not grupo:
        # Sin ningun filtro es el total de toda la base.
        return f"{_mayuscula(sustantivo)} {{numero}} {{unidad}} en total."
    return f"{_mayuscula(sustantivo)} {{numero}} {{unidad}}{grupo}{_cuando(cuando)}."


def _cuando(cuando: str) -> str:
    return f" {cuando}" if cuando else ""


def _mayuscula(texto: str) -> str:
    return texto[:1].upper() + texto[1:] if texto else texto


def _nombre_legible(valor: str) -> str:
    """Como se escribe un valor de la base dentro de una frase.

    'BARRANQUILLA (CT)' -> 'Barranquilla'. El sufijo '(CT)' es una marca
    tecnica de la base, no parte del nombre del lugar.
    """
    limpio = re.sub(r"\s*\(CT\)\s*$", "", str(valor)).strip()
    if not limpio:
        return str(valor)
    if limpio == limpio.upper():
        return limpio.title()
    return limpio


def _lista_de_grupos(filas: list[tuple], unidad: str) -> str:
    """Texto con los primeros grupos de una consulta agrupada."""
    piezas = []
    for fila in filas[:5]:
        etiqueta = str(fila[0])
        valor = _fmt_numero(fila[-1])
        piezas.append(f"{etiqueta} ({valor} {unidad})")
    if len(filas) > 5:
        piezas.append(f"y {len(filas) - 5} más")
    return "Estos son los primeros: " + ", ".join(piezas) + "."


def _tema(palabra: str) -> str:
    """El tema de una palabra, sin la terminacion.

    'incautaron' -> 'incaut', 'incautados' -> 'incaut'. Sirve para que el
    verbo de la pregunta y el sustantivo del catalogo se reconozcan como
    la misma palabra.
    """
    palabra = _sin_tildes(palabra).lower()
    for terminacion in (
        "aron", "ieron", "ando", "iendo", "ados", "adas", "ado", "ida",
        "ar", "er", "ir", "o", "a", "s", "es",
    ):
        if palabra.endswith(terminacion) and len(palabra) - len(terminacion) >= 4:
            return palabra[: -len(terminacion)]
    return palabra


def _misma_palabra(una: str, otra: str) -> bool:
    """True si dos palabras son la misma, con distinta terminacion.

    Se comparan por prefijo comun: 'hurtos' con 'hurto', 'recorrieron' con
    'recorrer'. La diferencia de longitud tiene que ser pequena, para que
    'kilometros' NO se confunda con 'kilo' (comparten prefijo, pero son
    cosas distintas).
    """
    if una == otra:
        return True
    corta, larga = sorted((una, otra), key=len)
    if len(corta) < 4 or len(larga) - len(corta) > 3:
        return False
    if larga.startswith(corta):
        return True
    # Ultimo recurso: el tema verbal. 'incautaron' y 'incautados'.
    tema_corta, tema_larga = sorted((_tema(una), _tema(otra)), key=len)
    if len(tema_corta) < 4 or len(tema_larga) - len(tema_corta) > 3:
        return False
    return tema_larga.startswith(tema_corta)


def _palabras_de_contenido(pregunta: str) -> list[str]:
    """Las palabras que dicen QUE se pregunta.

    Se quitan el andamiaje ('cuantos', 'hubo', 'en'), las palabras de la
    metrica ('casos', 'gramos'), los meses y los numeros. Lo que queda es
    el sujeto de la pregunta.
    """
    palabras = re.findall(r"[a-zA-Z]+", _sin_tildes(pregunta).lower())
    return [
        palabra
        for palabra in palabras
        if palabra not in PALABRAS_DE_ANDAMIAJE
        and palabra not in PALABRAS_DE_METRICA
        and palabra not in MESES_CONOCIDOS
    ]


def _palabras_cubiertas(
    filtros: dict[str, Any], catalogo: mod_catalogo.Catalogo
) -> set[str]:
    """Palabras que los filtros resueltos ya explican."""
    cubiertas: set[str] = set(PALABRAS_DE_METRICA)
    cubiertas |= MESES_CONOCIDOS

    def anadir(texto: str) -> None:
        for palabra in re.findall(r"[a-zA-Z]+", _sin_tildes(texto).lower()):
            cubiertas.add(palabra)
            if len(palabra) > 3 and palabra.endswith("s"):
                cubiertas.add(palabra[:-1])

    nombres_delito = []
    if filtros.get("delito"):
        nombres_delito.append(str(filtros["delito"]))
    nombres_delito.extend(str(nombre) for nombre in filtros.get("delitos", []))
    for nombre_delito in nombres_delito:
        for delito in catalogo.delitos.values():
            if delito.nombre.upper() == nombre_delito.upper():
                anadir(delito.nombre)
                for sinonimo in delito.sinonimos:
                    anadir(sinonimo)
                break
    if filtros.get("municipio"):
        anadir(str(filtros["municipio"]))
    if filtros.get("departamento"):
        anadir(str(filtros["departamento"]))
    if filtros.get("mes"):
        anadir(str(filtros["mes"]))
    return cubiertas


def _no_entiendo(catalogo: mod_catalogo.Catalogo) -> str:
    """Respuesta para una pregunta de datos que no se pudo resolver.

    Es natural, sin cifras y sin consulta, y sugiere ejemplos que SI
    funcionan. Los ejemplos se arman con delitos que existen de verdad en la
    base, para que no sean una promesa falsa.
    """
    ejemplos = _ejemplos_de_pregunta(catalogo)
    lista = " ".join(f"- {ejemplo}" for ejemplo in ejemplos)
    return (
        "No entendí bien la pregunta, así que prefiero no darte una cifra "
        "que podría estar equivocada. Puedes preguntarme cosas como:\n"
        f"{lista}"
    )


def _ejemplos_de_pregunta(catalogo: mod_catalogo.Catalogo) -> list[str]:
    """Tres ejemplos de preguntas que el chat si resuelve.

    Los delitos se eligen del catalogo, pero por su METRICA: los de gramos
    son los de incautacion, para no sugerir "gramos de hurtos a personas",
    que no tiene sentido. Cada ejemplo es distinto del anterior.
    """
    por_metrica: dict[str, list[str]] = {}
    for delito in catalogo.delitos.values():
        por_metrica.setdefault(delito.metrica, []).append(delito.nombre)

    def clave(texto: str) -> str:
        """Sin tildes y en minusculas, para COMPARAR nombres."""
        return _sin_tildes(str(texto)).strip().lower()

    def de_metrica(metrica: str, excluye: set[str]) -> str | None:
        for nombre in sorted(por_metrica.get(metrica, [])):
            if clave(nombre) not in excluye:
                return clave(nombre)
        return None

    def preferido(
        nombres: tuple[str, ...], excluye: set[str], metrica: str
    ) -> str | None:
        """El primero de las preferencias que exista en esa metrica.

        La comparacion es sin tildes ni mayusculas: el catalogo escribe
        'Incautacion de Estupefacientes' y la preferencia es
        'incautacion de estupefacientes'.
        """
        for nombre in nombres:
            buscada = clave(nombre)
            for otro in por_metrica.get(metrica, []):
                if clave(otro) == buscada and buscada not in excluye:
                    return buscada
        return None

    usados: set[str] = set()
    # Delitos que la gente entiende de una vez, para que el ejemplo se lea
    # natural. Los de gramos van aparte: son los de incautacion.
    casos = (
        preferido(("hurto a personas", "hurto a comercio", "homicidios"), usados, "casos")
        or de_metrica("casos", usados)
        or "hurtos a personas"
    )
    usados.add(casos)
    segundo = (
        preferido(
            ("homicidios", "hurtos a comercio", "lesiones personales"), usados, "casos"
        )
        or de_metrica("casos", usados)
        or "homicidios"
    )
    usados.add(segundo)
    # Los gramos son solo de los delitos de incautacion de estupefacientes:
    # las armas de fuego se cuentan en unidades, no en gramos, asi que un
    # ejemplo de 'gramos de armas de fuego' no significa nada.
    gramos = preferido(("incautacion de estupefacientes",), usados, "cantidad_incautada")
    if not gramos:
        gramos = next(
            (
                clave(nombre)
                for nombre in sorted(por_metrica.get("cantidad_incautada", []))
                if "arma" not in clave(nombre) and clave(nombre) not in usados
            ),
            None,
        )
    if not gramos:
        gramos = "estupefacientes"
    return [
        f"¿Cuántos casos de {casos} hubo en Barranquilla?",
        f"¿En qué mes hubo más casos de {segundo}?",
        f"¿Cuántos gramos se incautaron de {gramos}?",
    ]


def _pregunta_por_cual(
    opciones: list[str], valores: mod_valores.Valores
) -> str:
    """Texto que pide a la persona que elija entre varias opciones.

    Cuando son municipios se dice de que departamento es cada uno: 'ARMENIA'
    existe en Antioquia y 'ARMENIA (CT)' en Quindio, y son distintos.
    """
    departamentos = valores.departamento_de(opciones)
    piezas = []
    for opcion in opciones[:8]:
        depto = departamentos.get(opcion)
        piezas.append(f"{opcion} ({depto})" if depto else opcion)
    if len(opciones) > 8:
        piezas.append("...")
    lista = ", ".join(piezas)
    # Si las opciones son nombres de delito, se pregunta por el delito.
    if all(opcion == opcion.upper() for opcion in opciones) and any(
        opcion in valores.valores("delito") for opcion in opciones
    ):
        return (
            "Esa palabra corresponde a varias categorías de delito: "
            + lista
            + ". ¿Cuál te sirve?"
        )
    return (
        "Encontré varios lugares que se parecen a ese nombre: "
        + lista
        + ". ¿Cuál te sirve?"
    )


def _rellenar_frase(
    frase: str,
    numero: Any,
    unidad: str,
    texto_numero: str,
    etiqueta: str | None,
    pregunta: str,
    contexto: dict[str, str] | None = None,
    columna_grupo: str | None = None,
) -> str:
    """Texto final: la frase del modelo con la cifra verificada de la base.

    Si la frase del modelo trae una cifra que no es la de la consulta (ni un
    dato que la persona misma escribio), esa frase era inventada y se
    reemplaza por una redaccion con el dato verificado.
    """
    if not frase.strip():
        return f"El total verificado en la base es {texto_numero}."

    contexto = contexto or {}

    # {numero} es solo la cifra: la unidad va en {unidad}.
    texto = frase.replace("{numero}", texto_numero.split()[0])
    texto = texto.replace("{unidad}", unidad)
    for clave, valor in contexto.items():
        texto = texto.replace("{" + clave + "}", valor)
    # {etiqueta} y el marcador de la columna del grupo valen lo mismo: el
    # nombre del grupo que devolvio la consulta.
    if "{etiqueta}" in texto:
        texto = texto.replace("{etiqueta}", etiqueta or "")
    if columna_grupo and f"{{{columna_grupo}}}" in texto:
        texto = texto.replace(f"{{{columna_grupo}}}", etiqueta or "")
    texto = texto.strip()

    # Si la frase nombra un delito o un lugar que el servidor si resolvio,
    # pero el modelo no los puso, se completan: la respuesta debe decir de
    # que habla.
    texto = _completar_contexto(texto, contexto, etiqueta)

    # La unica cifra valida es la que salio de la consulta. Tambien se
    # admiten las que escribio la persona en su pregunta (el ano, por
    # ejemplo), porque esas no salen del catalogo ni de la memoria.
    def sin_separadores(cifra: str) -> str:
        return cifra.replace(".", "").replace(",", "")

    cifras = {sin_separadores(c) for c in re.findall(r"\d[\d.,]*", texto)}
    valor = float(numero)
    if valor.is_integer():
        validas = {str(int(valor)), sin_separadores(_fmt_numero(numero))}
    else:
        validas = {
            sin_separadores(str(valor)),
            sin_separadores(_fmt_numero(numero)),
            sin_separadores(f"{valor:.2f}"),
        }
    validas |= {
        sin_separadores(c) for c in re.findall(r"\d[\d.,]*", pregunta)
    }
    # El ano que resolvio el servidor tambien vale: en 'en lo que va del
    # ano' la persona no escribio el ano, pero el filtro si lo puso, y la
    # respuesta lo nombra. Sin esto, la frase entera se descarta.
    for clave in ("anio",):
        if contexto.get(clave):
            validas.add(sin_separadores(str(contexto[clave])))
    if cifras - validas:
        return f"El total verificado en la base es {texto_numero}."
    return texto


def _completar_contexto(
    texto: str, contexto: dict[str, str], etiqueta: str | None
) -> str:
    """Agrega el delito o el lugar que la pregunta mencionaba y faltaron.

    Sin esto la respuesta queda como '970 casos de' o '970 casos en 2024',
    que no dice de que habla.
    """
    texto = texto.strip()
    for clave, valor in contexto.items():
        if not valor or f"{{{clave}}}" in texto:
            continue
        if valor.lower() in texto.lower():
            continue
        if clave == "delito":
            texto = _insertar(texto, f" de {valor}")
        elif clave == "lugar":
            texto = _insertar(texto, f" en {valor}")
        elif clave == "anio":
            texto = _insertar(texto, f" en {valor}")
    return texto


def _insertar(texto: str, fragmento: str) -> str:
    """Mete un fragmento antes del punto final, o al final."""
    texto = texto.rstrip()
    if texto.endswith("."):
        return texto[:-1].rstrip() + fragmento + "."
    if texto.endswith("!") or texto.endswith("?"):
        return texto[:-1].rstrip() + fragmento + texto[-1]
    return texto + fragmento + "."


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
        "base": {"ruta": str(RUTA_BASE), "en_memoria": EN_MEMORIA},
        "modelo": mod_modelo.estado(),
    }


@app.get("/")
def raiz() -> dict[str, str]:
    return {
        "servicio": "Indecol Chat",
        "preguntar": 'POST /preguntar  {"pregunta": "..."}',
        "salud": "GET /salud",
    }
