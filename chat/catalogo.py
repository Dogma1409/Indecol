"""
Carga y verificacion del catalogo OKF firmado.

Al arrancar:
  1. Verifica la firma (hashes de cada archivo + Ed25519 sobre el manifiesto).
  2. Revisa la anti-basura (caracteres no permitidos).
  3. Parsea los conceptos (index, tematicas, delitos) en memoria.

Si algo falla, el servidor NO levanta: se lanza CatalogError con el motivo.
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

# Caracteres permitidos en los archivos del catalogo.
PERMITIDOS = set(
    "áéíóúÁÉÍÓÚñÑüÜ¿¡°–—·“”‘’…«»←→↗↑↓⇧⇩⇦⇒⇐⇔↔•●○▪▫✓✔✕✖≈≤≥≠±∞☰⋮⋯※¶§†‡−–—"
    "🚔💰🛡️💻🏛️🔗🏠🌳🚦📊🔴🟢🟡🔵⚫⚪"
)


class CatalogError(RuntimeError):
    """El catalogo no supero la verificacion. El servidor no debe arrancar."""


# Palabras que no identifican un delito por si solas.
PALABRAS_GENERICAS = {
    # Delitos y medidas
    "delito", "delitos", "caso", "casos", "total", "totales", "numero",
    "crimen", "registro", "registros", "datos", "reportados", "reporto",
    "registraron", "ocurrieron", "ocurrio", "pasaron",
    # Preguntas
    "cuanto", "cuantos", "cuanta", "cuantas", "cual", "cuales", "que",
    "donde", "tiene", "tienen", "mas", "menos", "hubo", "hay", "tuvo",
    "fueron", "se",
    # Lugares y tiempo (se filtran aparte)
    "municipio", "ciudad", "departamento", "departamentos", "ano", "anio",
    "anios", "mes", "meses", "region", "gracia", "favor", "durante",
    "entre", "para", "por", "con", "una", "uno", "unos", "unas",
    # Preposiciones, articulos y conjunciones: no identifican un delito.
    # Sin esta lista, 'en' coincidia con el sinonimo 'amenazas EN contra
    # de' y 'cuantos casos hay en total?' salia como 7 delitos distintos.
    "en", "de", "del", "a", "al", "la", "el", "los", "las", "un", "y", "o",
    "u", "lo", "le", "les", "su", "sus", "mi", "mis", "tu", "tus",
    "nos", "nuestro", "esta", "este", "esto", "ese", "aquel",
}

# Puntuacion minima para considerar que un delito encaja con la pregunta.
UMBRAL_MINIMO = 50

# Un termino GENERICO ("hurtos", "robos") no es un delito: es un grupo de
# delitos que se suman. El grupo se decide por la palabra que lleva el
# nombre oficial: HURTO son los seis delitos de hurto (a personas, a
# comercio, a automotores, a motocicletas, a residencias y a entidades
# financieras). Abigeato y Pirateria Terrestre son de la tematica de los
# hurtos pero NO son hurtos, y no entran.
CLAVE_GRUPO_HURTO = "HURTO"


@dataclass
class Concepto:
    """Un concepto OKF (un .md del bundle)."""
    path: str
    type: str
    title: str
    description: str
    frontmatter: dict[str, Any]
    body: str

    @property
    def texto(self) -> str:
        """Frontmatter + cuerpo, para mandarle al modelo."""
        return self.body


@dataclass
class Delito:
    """Un delito del catalogo: CONCEPTOS, no cifras.

    No se guarda ningun total. El catalogo dice que delito es, que tematica
    tiene, que metrica se le suma y como se llama cada sinonimo. La cifra la
    da la base, consultada en el momento de la pregunta.
    """

    slug: str
    nombre: str
    tematica: str
    tematica_slug: str
    metrica: str
    unidad: str
    desde: int
    hasta: int
    sinonimos: list[str]
    concepto: Concepto | None = None


@dataclass
class Catalogo:
    """Catalogo OKF verificado y en memoria."""
    indice: Concepto
    tematicas: dict[str, Concepto] = field(default_factory=dict)
    delitos: dict[str, Delito] = field(default_factory=dict)
    conceptos_fuente: list[Concepto] = field(default_factory=list)
    computaciones: list[Concepto] = field(default_factory=list)
    manifiesto: dict[str, Any] = field(default_factory=dict)
    key_id: str = ""
    hash_manifiesto: str = ""
    ruta: Path | None = None

    # ------------------------------------------------------------------ #
    def buscar_delito_puntuado(
        self, texto: str
    ) -> list[tuple[int, Delito]]:
        """Busca delitos por nombre o sinonimo, con su puntuacion.

        La puntuacion dice que tan fuerte es la coincidencia: 100 es el
        nombre oficial del delito escrito tal cual, 95 un sinonimo completo,
        85-92 una coincidencia parcial, y valores bajos (50) son palabras
        sueltas en comun. El consumidor usa ese dato para no responder con
        un delito equivocado.
        """
        consulta = normalize(texto)
        if not consulta:
            return []
        # Se quitan las palabras vacias de la consulta.
        palabras_consulta = [
            p for p in consulta.split()
            if p and p not in PALABRAS_GENERICAS
        ]
        if not palabras_consulta:
            return []

        puntajes: list[tuple[int, Delito]] = []
        for delito in self.delitos.values():
            mejor = 0

            # 1) El nombre oficial del delito aparece tal cual en la pregunta.
            nombre = normalize(delito.nombre)
            if nombre and _frase_contiene(consulta, nombre):
                mejor = max(mejor, 100)
            elif nombre and nombre in consulta:
                mejor = max(mejor, 92)

            # 2) Un sinonimo aparece tal cual en la pregunta.
            for sinonimo in delito.sinonimos:
                s = normalize(sinonimo)
                if not s:
                    continue
                palabras_s = [p for p in s.split() if p not in PALABRAS_GENERICAS]
                if not palabras_s:
                    continue
                if s == consulta:
                    mejor = max(mejor, 98)
                    continue
                if _frase_contiene(consulta, s):
                    mejor = max(mejor, 95)
                    continue
                if s in consulta and set(palabras_s) & set(palabras_consulta):
                    mejor = max(mejor, 90)
                    continue
                if consulta in s and set(palabras_s) & set(palabras_consulta):
                    mejor = max(mejor, 85)
                    continue

                # 3) Coincidencia por palabras significativas.
                comunes = set(palabras_s) & set(palabras_consulta)
                if not comunes:
                    # Variantes verbales ("mato" ~ "matar") y plurales
                    # ("hurtos" ~ "hurto").
                    for ps in palabras_s:
                        for pc in palabras_consulta:
                            if len(ps) >= 4 and len(pc) >= 4 and (
                                ps.startswith(pc) or pc.startswith(ps)
                            ):
                                comunes = {ps}
                                break
                        if comunes:
                            break
                if comunes:
                    ratio = len(comunes) / max(len(palabras_consulta), 1)
                    exactas = len(comunes & set(palabras_consulta))
                    mejor = max(mejor, int(60 * ratio) + 15 * exactas)
            if mejor >= UMBRAL_MINIMO:
                puntajes.append((mejor, delito))
        # Desempate: a igual puntuacion, el nombre mas corto (mas especifico).
        puntajes.sort(key=lambda item: (-item[0], len(item[1].nombre)))
        return puntajes

    # ------------------------------------------------------------------ #
    def delitos_de_hurto(self) -> list[Delito]:
        """Los delitos de hurto: los que llevan HURTO en el nombre oficial.

        Se derivan del catalogo, no se escriben a mano: si la base cambia,
        el grupo cambia con ella.
        """
        encontrados = [
            delito
            for delito in self.delitos.values()
            if CLAVE_GRUPO_HURTO in normalize(delito.nombre).upper()
        ]
        return sorted(encontrados, key=lambda d: d.nombre)

    # ------------------------------------------------------------------ #
    def buscar_delito(self, texto: str) -> list[Delito]:
        """Busca delitos por nombre o sinonimo. Devuelve los que coinciden.

        Palabras genericas ("delito", "casos", "total", "cuantos") no cuentan
        como coincidencia: si solo aparece una de esas, no hay ningun delito
        que encaje.
        """
        return [delito for _, delito in self.buscar_delito_puntuado(texto)]

    # ------------------------------------------------------------------ #
    def buscar_tematica(self, texto: str) -> list[Concepto]:
        consulta = normalize(texto)
        encontrados = []
        for slug, concepto in self.tematicas.items():
            nombre = normalize(concepto.title)
            if consulta and (consulta in nombre or nombre in consulta):
                encontrados.append(concepto)
        return encontrados

    def conceptos_relevantes(self, tema: str, limite: int = 12) -> list[Concepto]:
        """Conceptos OKF que hay que mandarle al modelo. Minimo de tokens."""
        encontrados: list[Concepto] = []
        terminos = {normalize(t) for t in re.split(r"[^\wÁÉÍÓÚáéíóúÑñ]+", tema) if len(t) > 2}
        if not terminos:
            return [self.indice]
        for delito in self.buscar_delito(tema):
            if delito.concepto and delito.concepto not in encontrados:
                encontrados.append(delito.concepto)
        for concepto in self.tematicas.values():
            nombre = normalize(concepto.title)
            if any(t in nombre for t in terminos):
                encontrados.append(concepto)
        if not encontrados:
            encontrados.append(self.indice)
        return encontrados[:limite]

    def resumen(self) -> str:
        """Texto compacto del catalogo para el prompt del modelo.

        Solo CONCEPTOS: nombre, tematica, metrica, sinonimos y las columnas
        de la base. Los totales precalculados del bundle NO se pasan al
        modelo: la cifra la da la consulta, no el catalogo.
        """
        lineas = [
            f"CATALOGO INDECOL (SIEDCO 2020-2026). {len(self.delitos)} delitos, "
            f"{len(self.tematicas)} tematicas.",
            "",
            "DELITOS (nombre | tematica | metrica | sinonimos):",
        ]
        for delito in sorted(self.delitos.values(), key=lambda d: d.nombre):
            lineas.append(
                f"- {delito.nombre} | {delito.tematica} | {delito.metrica} | "
                f"{', '.join(delito.sinonimos[:4])}"
            )
        lineas += [
            "",
            "METRICAS VALIDAS (solo estas dos, NUNCA 'cantidad'):",
            "- casos (unidad: casos) -> SUM(CAST(casos AS DOUBLE))",
            "- cantidad_incautada (unidad: gramos) -> SUM(CAST(cantidad_incautada AS DOUBLE))",
            "",
            "COLUMNAS DE DataBase/hecho.csv: tematica, delito, año, mes, departamento,",
            "codigo_dane, municipio, edad, genero, zona, dia, descripcion_conducta,",
            "cantidad, region, clase_sitio, clase_bien, unidad, armas_medios, tipo_bien,",
            "vehiculo, casos, cantidad_incautada",
        ]
        return "\n".join(lineas)


# ------------------------------------------------------------------ #
# Utilidades
# ------------------------------------------------------------------ #
def normalize(value: Any) -> str:
    """Texto comparable: sin tildes, en minusculas y sin puntuacion.

    La puntuacion se cambia por espacio y no se borra, para que las palabras
    no queden pegadas: 'hubo?' debe verse como 'hubo', si no la palabra se
    escapa de la lista de palabras genericas y las coincidencias del
    catalogo fallan ('cuantos robos hubo?' no encuentra ningun delito).
    """
    text = unicodedata.normalize("NFKD", str(value or ""))
    sin_acentos = "".join(c for c in text if not unicodedata.combining(c))
    sin_puntuacion = re.sub(r"[^\w\s]", " ", sin_acentos, flags=re.UNICODE)
    return re.sub(r"\s+", " ", sin_puntuacion).casefold().strip()


def _singular(palabra: str) -> str:
    """'hurtos' -> 'hurto'. Tolerancia minima a plurales.

    Se usa solo para COMPARAR, nunca para guardar. 'comercios' -> 'comercio',
    'hurtos' -> 'hurto'. Palabras de 3 letras o menos no se tocan ('mes',
    'pais'), y las terminadas en 'ss' tampoco ('agres' no es 'agr').
    """
    if len(palabra) > 3 and palabra.endswith("s") and not palabra.endswith("ss"):
        return palabra[:-1]
    return palabra


def _frase_contiene(texto: str, frase: str) -> bool:
    """True si la frase aparece en el texto como secuencia de palabras.

    'hurto a personas' aparece en 'cuantos casos de hurto a personas hubo'
    -> True. Pero 'hurto' NO aparece en 'hurto a personas' como frase
    completa, para no hacer match a medias.

    Se toleran los plurales: 'hurtos a comercio' encaja con 'hurto a
    comercio', porque el usuario escribe en plural y el catalogo usa el
    nombre oficial en singular.
    """
    if not frase or not texto:
        return False
    palabras_texto = texto.split()
    palabras_frase = frase.split()
    if len(palabras_frase) > len(palabras_texto):
        return False
    for inicio in range(len(palabras_texto) - len(palabras_frase) + 1):
        trozo = palabras_texto[inicio:inicio + len(palabras_frase)]
        if all(
            a == b or _singular(a) == _singular(b)
            for a, b in zip(trozo, palabras_frase)
        ):
            return True
    return False


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while True:
            block = handle.read(8 << 20)
            if not block:
                break
            digest.update(block)
    return digest.hexdigest()


def _parse_frontmatter(text: str) -> tuple[dict[str, Any], str]:
    """Separa el frontmatter YAML (sencillo) del cuerpo."""
    if not text.startswith("---"):
        return {}, text
    fin = text.find("\n---", 3)
    if fin == -1:
        return {}, text
    bloque = text[3:fin].strip("\n")
    cuerpo = text[fin + 4:].lstrip("\n")
    datos: dict[str, Any] = {}
    clave_actual = None
    for linea in bloque.splitlines():
        if not linea.strip() or linea.strip().startswith("#"):
            continue
        if linea.startswith("  - ") and clave_actual:
            valor = linea[4:].strip()
            datos.setdefault(clave_actual, [])
            if isinstance(datos[clave_actual], list):
                datos[clave_actual].append(valor)
            continue
        if ":" not in linea:
            continue
        clave, _, valor = linea.partition(":")
        clave = clave.strip()
        valor = valor.strip()
        if valor.startswith("[") and valor.endswith("]"):
            interior = valor[1:-1].strip()
            datos[clave] = (
                [v.strip().strip("\"'") for v in interior.split(",") if v.strip()]
                if interior else []
            )
        elif valor.startswith("{") and valor.endswith("}"):
            datos[clave] = valor
        elif valor == "":
            datos[clave] = []
            clave_actual = clave
        else:
            valor = valor.strip("\"'")
            try:
                datos[clave] = int(valor)
            except ValueError:
                try:
                    datos[clave] = float(valor)
                except ValueError:
                    datos[clave] = valor
            clave_actual = None
    return datos, cuerpo


# ------------------------------------------------------------------ #
# Verificacion
# ------------------------------------------------------------------ #
def verificar_anti_basura(ruta: Path) -> list[str]:
    """Revisa caracteres no permitidos en los .md del bundle."""
    problemas = []
    for archivo in sorted(ruta.rglob("*.md")):
        texto = archivo.read_text(encoding="utf-8")
        for numero, linea in enumerate(texto.splitlines(), 1):
            for caracter in linea:
                if ord(caracter) > 127 and caracter not in PERMITIDOS:
                    problemas.append(
                        f"{archivo.relative_to(ruta)}:{numero}  {caracter!r} "
                        f"(U+{ord(caracter):04X})"
                    )
                    break
    return problemas


def verificar_firma(ruta: Path) -> tuple[dict[str, Any], str]:
    """Verifica hashes + Ed25519. Devuelve (manifiesto, key_id)."""
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

    manifiesto_path = ruta / "okf.manifest.json"
    if not manifiesto_path.is_file():
        raise CatalogError(f"No se encontro el manifiesto en {manifiesto_path}")

    manifiesto = json.loads(manifiesto_path.read_text(encoding="utf-8"))

    # --- paso 1: hashes de cada archivo ---
    listados = {item["path"]: item["sha256"] for item in manifiesto.get("files", [])}
    en_disco = {
        p.relative_to(ruta).as_posix(): p
        for p in sorted(ruta.rglob("*"))
        if p.is_file() and p != manifiesto_path
    }
    problemas = []
    for path, esperado in sorted(listados.items()):
        if path not in en_disco:
            problemas.append(f"falta el archivo listado: {path}")
            continue
        if sha256_file(en_disco[path]) != esperado:
            problemas.append(f"archivo alterado: {path}")
    for path in sorted(set(en_disco) - set(listados)):
        problemas.append(f"archivo no listado en el manifiesto: {path}")
    if problemas:
        raise CatalogError(
            "El catalogo no supero la verificacion de integridad:\n  - "
            + "\n  - ".join(problemas)
        )

    # --- paso 2: firma Ed25519 ---
    firma = manifiesto.get("signature")
    if not firma:
        raise CatalogError("El manifiesto no lleva firma.")

    jwks_path = ruta / "public_keys.json"
    if not jwks_path.is_file():
        raise CatalogError("Falta public_keys.json: no se puede verificar la firma.")
    jwks = json.loads(jwks_path.read_text(encoding="utf-8"))
    publica = None
    for entrada in jwks.get("keys", []):
        if entrada.get("key_id") == firma.get("key_id"):
            publica = base64.urlsafe_b64decode(
                entrada["public_key"] + "=" * (-len(entrada["public_key"]) % 4)
            )
            break
    if publica is None:
        raise CatalogError(
            f"No se encontro la clave publica para {firma.get('key_id')}."
        )

    payload = {k: v for k, v in manifiesto.items() if k != "signature"}
    canonico = json.dumps(
        payload, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    try:
        base64_ = base64.urlsafe_b64decode(
            firma["sig"] + "=" * (-len(firma["sig"]) % 4)
        )
        Ed25519PublicKey.from_public_bytes(publica).verify(base64_, canonico)
    except InvalidSignature as exc:
        raise CatalogError(
            "La firma Ed25519 no valida: el manifiesto fue alterado o la clave no corresponde."
        ) from exc

    return manifiesto, firma.get("key_id", "")


def hash_manifiesto(ruta: Path) -> str:
    """Huella del manifiesto: se cita en cada respuesta como fuente."""
    manifiesto = ruta / "okf.manifest.json"
    return hashlib.sha256(manifiesto.read_bytes()).hexdigest() if manifiesto.is_file() else ""


# ------------------------------------------------------------------ #
# Carga
# ------------------------------------------------------------------ #
def cargar_catalogo(ruta: Path) -> Catalogo:
    """Verifica y carga el catalogo. Lanza CatalogError si algo falla."""
    ruta = Path(ruta)
    if not ruta.is_dir():
        raise CatalogError(f"No existe el directorio del catalogo: {ruta}")

    manifiesto, key_id = verificar_firma(ruta)

    problemas = verificar_anti_basura(ruta)
    if problemas:
        raise CatalogError(
            "El catalogo contiene caracteres no permitidos:\n  - "
            + "\n  - ".join(problemas[:20])
        )

    indice_path = ruta / "index.md"
    if not indice_path.is_file():
        raise CatalogError(f"Falta el indice del catalogo: {indice_path}")

    fm_indice, cuerpo_indice = _parse_frontmatter(indice_path.read_text(encoding="utf-8"))
    indice = Concepto(
        path="index.md",
        type=fm_indice.get("type", "Index"),
        title=fm_indice.get("title", "Catalogo Indecol"),
        description=fm_indice.get("description", ""),
        frontmatter=fm_indice,
        body=cuerpo_indice,
    )

    catalogo = Catalogo(
        indice=indice,
        manifiesto=manifiesto,
        key_id=key_id,
        hash_manifiesto=hash_manifiesto(ruta),
        ruta=ruta,
    )

    for archivo in sorted((ruta / "tematicas").glob("*.md")):
        fm, cuerpo = _parse_frontmatter(archivo.read_text(encoding="utf-8"))
        concepto = Concepto(
            path=archivo.relative_to(ruta).as_posix(),
            type=fm.get("type", "Tematica"),
            title=str(fm.get("title", archivo.stem)),
            description=str(fm.get("description", "")),
            frontmatter=fm,
            body=cuerpo,
        )
        catalogo.tematicas[archivo.stem] = concepto

    for archivo in sorted((ruta / "delitos").glob("*.md")):
        fm, cuerpo = _parse_frontmatter(archivo.read_text(encoding="utf-8"))
        concepto = Concepto(
            path=archivo.relative_to(ruta).as_posix(),
            type=fm.get("type", "Metric"),
            title=str(fm.get("title", archivo.stem)),
            description=str(fm.get("description", "")),
            frontmatter=fm,
            body=cuerpo,
        )
        sinonimos = fm.get("x-indecol-sinonimos", [])
        if isinstance(sinonimos, str):
            sinonimos = [sinonimos]
        delito = Delito(
            slug=archivo.stem,
            nombre=str(fm.get("title", archivo.stem)),
            tematica=str(fm.get("x-indecol-tematica", "")),
            tematica_slug=str(fm.get("x-indecol-tematica-slug", "")),
            metrica=str(fm.get("x-indecol-metrica", "casos")),
            unidad=str(fm.get("x-indecol-unidad", "casos")),
            desde=int(fm.get("x-indecol-desde", 0) or 0),
            hasta=int(fm.get("x-indecol-hasta", 0) or 0),
            sinonimos=[str(s) for s in sinonimos],
            concepto=concepto,
        )
        catalogo.delitos[delito.slug] = delito

    for archivo in sorted((ruta / "fuente").glob("*.md")):
        fm, cuerpo = _parse_frontmatter(archivo.read_text(encoding="utf-8"))
        catalogo.conceptos_fuente.append(Concepto(
            path=archivo.relative_to(ruta).as_posix(),
            type=fm.get("type", "Dataset"),
            title=str(fm.get("title", archivo.stem)),
            description=str(fm.get("description", "")),
            frontmatter=fm,
            body=cuerpo,
        ))

    for archivo in sorted((ruta / "computaciones").glob("*.md")):
        fm, cuerpo = _parse_frontmatter(archivo.read_text(encoding="utf-8"))
        catalogo.computaciones.append(Concepto(
            path=archivo.relative_to(ruta).as_posix(),
            type=fm.get("type", "Attested Computation"),
            title=str(fm.get("title", archivo.stem)),
            description=str(fm.get("description", "")),
            frontmatter=fm,
            body=cuerpo,
        ))

    return catalogo
