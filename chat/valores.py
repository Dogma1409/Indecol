"""
Valores REALES de las columnas de DataBase/hecho.csv, para resolver nombres.

REGLA DE ORO: ningun nombre se inventa. Antes de filtrar por municipio,
departamento o delito, el valor escrito (por la persona o por el modelo) se
resuelve contra los valores DISTINCT de esa columna en la base. Se comparan
sin tildes y en mayusculas, tolerando plurales.

Ejemplos:
    'BARRANQUILLA'  -> 'BARRANQUILLA (CT)'   (unico valor)
    'HOMICIDIO'     -> 'HOMICIDIOS'           (plural)
    'ARMENIA'       -> dos municipios distintos -> hay que preguntar cual
    'ROBO DE SEMINATRIFUGO' -> no existe -> se dice que no existe

El sufijo ' (CT)' marca el municipio como cabecera. OJO: 'ARMENIA' y
'ARMENIA (CT)' son municipios DISTINTOS (Antioquia y Quindio). Por eso, si
el nombre sin sufijo corresponde a mas de un valor real, se pregunta cual
es en vez de elegir uno.
"""

from __future__ import annotations

import re
import unicodedata
from typing import Any

# Sufijo que algunos municipios llevan en la base.
SUFIJO_CT = " (CT)"

# Columnas cuyos valores se resuelven contra la base.
COLUMNAS = ("delito", "departamento", "municipio", "mes")


def normalizar(texto: Any) -> str:
    """Sin tildes, en mayusculas y con espacios colapsados."""
    descompuesto = unicodedata.normalize("NFKD", str(texto or ""))
    sin_acentos = "".join(c for c in descompuesto if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", sin_acentos.upper()).strip()


def _sin_sufijo_ct(texto: str) -> str:
    return texto[: -len(SUFIJO_CT)].strip() if texto.endswith(SUFIJO_CT) else texto


def _singular(palabra: str) -> str:
    """'HOMICIDIOS' -> 'HOMICIDIO'. Solo para COMPARAR."""
    if len(palabra) > 3 and palabra.endswith("S") and not palabra.endswith("SS"):
        return palabra[:-1]
    return palabra


def _singular_frase(frase: str) -> str:
    return " ".join(_singular(palabra) for palabra in frase.split())


class Valores:
    """Los valores DISTINCT reales de las columnas, con su resolucion."""

    def __init__(self, ejecutor: Any, columnas: tuple[str, ...] = COLUMNAS):
        # El ejecutor se guarda para poder consultar el departamento de un
        # municipio cuando hay varias opciones con el mismo nombre.
        self._ejecutor = ejecutor
        self._indice_lugar: dict[str, list[tuple[str, str]]] = {}
        self.datos: dict[str, list[str]] = {}
        for columna in columnas:
            try:
                self.datos[columna] = list(ejecutor.valores_distintos(columna))
            except Exception:  # noqa: BLE001
                self.datos[columna] = []

    def valores(self, columna: str) -> list[str]:
        return self.datos.get(columna, [])

    # ------------------------------------------------------------------ #
    # Resolucion
    # ------------------------------------------------------------------ #
    def resolver(self, columna: str, literal: str) -> list[str]:
        """Valores de esa columna que corresponden al literal escrito.

        Devuelve la lista de coincidencias: vacia si no hay ninguna, una si
        es univoca, varias si hay que preguntar a la persona.
        """
        if literal is None:
            return []
        objetivo = normalizar(literal)
        if not objetivo:
            return []
        reales = self.datos.get(columna, [])
        if not reales:
            return []

        # 1. Coincidencia exacta (incluye el sufijo ' (CT)' si viene).
        exacta = [v for v in reales if normalizar(v) == objetivo]
        if exacta:
            # Si el literal NO trae el sufijo ' (CT)' pero el mismo nombre
            # base corresponde a varios valores reales, son municipios
            # distintos: hay que preguntar cual, no elegir uno.
            if not objetivo.endswith(SUFIJO_CT.strip()):
                grupo = self._grupo_por_nombre(columna, objetivo)
                if len(grupo) > 1:
                    return grupo
            return exacta

        # 2. Plural o singular ('HOMICIDIO' <-> 'HOMICIDIOS').
        variantes = {_singular_frase(objetivo)}
        if objetivo.endswith("S"):
            variantes.add(objetivo[:-1])
        else:
            variantes.add(objetivo + "S")
        plural = [
            v for v in reales if _singular_frase(normalizar(v)) in variantes
        ]
        if plural:
            return plural

        # 3. El literal es el nombre base de un valor con sufijo ' (CT)'.
        # Solo si no hay otra version sin sufijo: si la hay, son dos.
        grupo = self._grupo_por_nombre(columna, objetivo)
        if len(grupo) == 1:
            return grupo
        if len(grupo) > 1:
            return grupo

        return []

    def _grupo_por_nombre(self, columna: str, nombre: str) -> list[str]:
        """Valores reales que comparten el nombre base indicado."""
        objetivo = normalizar(nombre)
        return [
            v for v in self.datos.get(columna, [])
            if normalizar(_sin_sufijo_ct(v)) == objetivo
        ]

    def resolver_prefijo(self, columna: str, prefijo: str) -> list[str]:
        """Valores que empiezan por el prefijo (para un LIKE 'SAN%')."""
        objetivo = normalizar(prefijo)
        if not objetivo:
            return []
        return [
            v for v in self.datos.get(columna, [])
            if normalizar(v).startswith(objetivo)
        ]

    def canonico(self, columna: str, literal: str) -> str | None:
        """Valor unico de la base, o None si no hay o hay varios."""
        candidatos = self.resolver(columna, literal)
        return candidatos[0] if len(candidatos) == 1 else None

    # ------------------------------------------------------------------ #
    # Lugares: que nombre de la pregunta corresponde a que valor real
    # ------------------------------------------------------------------ #
    def buscar_lugar(self, texto: str) -> list[tuple[str, str]]:
        """Lugares de la base que la pregunta menciona.

        Devuelve [(columna, valor real)] con los valores EXACTOS de la base.
        Se buscan por el nombre tal como lo escribe la persona (sin el
        sufijo ' (CT)'), y se devuelven TODOS los que corresponden: si la
        base tiene 'ARMENIA' (Antioquia) y 'ARMENIA (CT)' (Quindio), los dos
        son candidatos y hay que preguntar cual quiere la persona.
        """
        if not self._indice_lugar:
            self._construir_indice_lugar()
        consulta = normalizar(texto)
        if not consulta:
            return []
        for clave in sorted(self._indice_lugar, key=len, reverse=True):
            if not re.search(rf"\b{re.escape(clave)}\b", consulta):
                continue
            encontrados: list[tuple[str, str]] = []
            for columna, valor in self._indice_lugar[clave]:
                if (columna, valor) not in encontrados:
                    encontrados.append((columna, valor))
            if encontrados:
                return encontrados
        return []

    def _construir_indice_lugar(self) -> None:
        """Indice nombre -> [(columna, valor real)] de municipios y depts."""
        indice: dict[str, list[tuple[str, str]]] = {}
        for columna in ("municipio", "departamento"):
            for valor in self.datos.get(columna, []):
                clave = normalizar(_sin_sufijo_ct(valor))
                if not clave:
                    continue
                indice.setdefault(clave, [])
                if (columna, valor) not in indice[clave]:
                    indice[clave].append((columna, valor))
        self._indice_lugar = indice

    def departamento_de(self, municipios: list[str]) -> dict[str, str]:
        """Departamento de cada municipio, para distinguir opciones.

        El departamento es un TEXTO de la base: no es una cifra, asi que
        consultarlo no rompe la regla de oro.
        """
        if not municipios:
            return {}
        try:
            ejecutor = getattr(self, "_ejecutor", None)
            if ejecutor is None:
                return {}
            placeholders = ", ".join("?" for _ in municipios)
            filas = ejecutor.conexion.execute(
                f"SELECT DISTINCT municipio, departamento FROM hechos "
                f"WHERE municipio IN ({placeholders})",
                list(municipios),
            ).fetchall()
        except Exception:  # noqa: BLE001
            return {}
        resultado: dict[str, str] = {}
        for municipio, departamento in filas:
            if municipio not in resultado and departamento:
                resultado[municipio] = departamento
        return resultado
