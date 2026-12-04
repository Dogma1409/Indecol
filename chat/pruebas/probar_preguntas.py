"""
Prueba el chat de datos contra el backend en :8000.

Uso:  ../indecol_venv/bin/python chat/pruebas/probar_preguntas.py

Los valores esperados NO estan escritos a mano: se calculan aqui con SQL
sobre DataBase/hecho.csv, con DuckDB. Si el chat responde otra cosa, es que
invento la cifra.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
CSV = RAIZ / "DataBase" / "hecho.csv"

# Las preguntas de referencia de la especificacion, mas las de conversacion.
PREGUNTAS = [
    "Cuántos casos de hurto a personas hubo en 2024?",
    "Cuántos hurtos a comercio hubo en Barranquilla en 2024?",
    "En qué mes hubo más casos de homicidios?",
    "Cuántos gramos de estupefacientes se incautaron en 2024?",
    "Cuántos casos de robo de Seminaritrifugo happened in 2024?",
    "hola",
    "¿cuántos casos hay en total?",
    "Cuántos registros hay en la base?",
    "Cuántos kilómetros se recorrieron en 2024?",
]


def preguntar(pregunta: str) -> dict:
    cuerpo = json.dumps({"pregunta": pregunta}).encode("utf-8")
    req = urllib.request.Request(
        "http://127.0.0.1:8000/preguntar",
        data=cuerpo,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    inicio = time.time()
    with urllib.request.urlopen(req, timeout=180) as r:
        datos = json.loads(r.read().decode("utf-8"))
    datos["_http_segundos"] = round(time.time() - inicio, 2)
    return datos


# ------------------------------------------------------------------ #
# Esperados calculados con SQL sobre el CSV (nunca a mano)
# ------------------------------------------------------------------ #
def esperados_con_sql() -> dict:
    """Calcula con DuckDB los valores que el chat debe reportar."""
    import duckdb

    con = duckdb.connect()
    con.execute(
        f"CREATE TABLE hechos AS SELECT * FROM read_csv_auto('{CSV.as_posix()}', "
        "header=true, all_varchar=true)"
    )

    def total(where: str = "") -> float:
        sql = "SELECT SUM(CAST(casos AS DOUBLE)) FROM hechos"
        if where:
            sql += " WHERE " + where
        valor = con.execute(sql).fetchone()[0]
        return float(valor or 0.0)

    def suma_gramos(where: str = "") -> float:
        sql = "SELECT SUM(CAST(cantidad_incautada AS DOUBLE)) FROM hechos"
        if where:
            sql += " WHERE " + where
        valor = con.execute(sql).fetchone()[0]
        return float(valor or 0.0)

    mes_mas_homicidios = con.execute(
        "SELECT mes FROM hechos WHERE delito = 'HOMICIDIOS' "
        "GROUP BY mes ORDER BY SUM(CAST(casos AS DOUBLE)) DESC LIMIT 1"
    ).fetchone()[0]

    # El delito que el catalogo reconoce como 'estupefacientes'.
    delito_estupefacientes = con.execute(
        "SELECT DISTINCT delito FROM hechos WHERE delito LIKE '%ESTUPEFACIENTES%'"
    ).fetchone()[0]

    return {
        "hurtos_a_personas_2024": total(
            "delito = 'HURTO A PERSONAS' AND CAST(\"año\" AS VARCHAR) = '2024'"
        ),
        "hurtos_a_comercio_barranquilla_2024": total(
            "delito = 'HURTO A COMERCIO' AND municipio = 'BARRANQUILLA (CT)' "
            "AND CAST(\"año\" AS VARCHAR) = '2024'"
        ),
        "gramos_2024": suma_gramos(
            f"delito = '{delito_estupefacientes}' "
            "AND CAST(\"año\" AS VARCHAR) = '2024'"
        ),
        "total_casos": total(),
        "total_registros": float(
            con.execute("SELECT COUNT(*) FROM hechos").fetchone()[0]
        ),
        "mes_mas_homicidios": mes_mas_homicidios,
    }


def _sin_cifras(texto: str) -> bool:
    """True si el texto no tiene ningun digito."""
    return not any(c.isdigit() for c in texto)


def _cifras_del_texto(texto: str) -> set[str]:
    """Las cifras que aparecen en un texto, sin separadores."""
    return {
        c.replace(".", "").replace(",", "")
        for c in re.findall(r"\d[\d.,]*", texto)
    }


def _cifras_validas(respuesta: dict, pregunta: str) -> set[str]:
    """Las cifras que el chat tiene permiso para reportar.

    La que salio de la consulta, mas las que la persona escribio en su
    pregunta (el ano, por ejemplo). Cualquier otra cifra en la respuesta
    es inventada.
    """
    validas: set[str] = set()
    numero = respuesta.get("numero")
    if numero is not None:
        try:
            valor = float(numero)
        except (TypeError, ValueError):
            valor = None
        if valor is not None:
            if valor.is_integer():
                validas.add(str(int(valor)))
            else:
                # 82337466640.4 -> '82337466640,4'
                validas.add(f"{valor:.2f}".rstrip("0").rstrip(".").replace(".", ","))
                validas.add(f"{valor:.2f}".replace(".", "").replace(",", ""))
    validas |= _cifras_del_texto(pregunta)
    return validas


def _verificar_cifras(respuestas: dict[str, dict]) -> list[str]:
    """Ninguna respuesta puede traer una cifra que no venga de su consulta."""
    fallos: list[str] = []
    for pregunta, d in respuestas.items():
        if not d.get("sql"):
            continue  # Sin consulta no hay cifra que verificar.
        texto = d.get("respuesta", "")
        extra = _cifras_del_texto(texto) - _cifras_validas(d, pregunta)
        if extra:
            fallos.append(
                f"cifra inventada en '{pregunta[:40]}': {sorted(extra)} "
                f"(respuesta: {texto[:90]})"
            )
    return fallos


def verificar(respuestas: dict[str, dict], esperados: dict) -> list[str]:
    """Devuelve la lista de fallos (vacia si todo cuadra)."""
    fallos: list[str] = []

    # --- hola: conversacion natural, sin consulta y sin numero ---
    hola = respuestas.get("hola")
    if hola is None:
        fallos.append("hola: no hubo respuesta")
    else:
        if hola.get("sql"):
            fallos.append("hola: ejecuto una consulta y debia conversar")
        if hola.get("numero") is not None:
            fallos.append("hola: reporto un numero y debia conversar")
        if not _sin_cifras(hola.get("respuesta", "")):
            fallos.append("hola: la respuesta tiene cifras")
        if hola.get("origen") != "conversacion":
            fallos.append(
                f"hola: origen '{hola.get('origen')}', se esperaba 'conversacion'"
            )
        if not hola.get("respuesta", "").strip():
            fallos.append("hola: la respuesta esta vacia")

    # --- total de casos: debe ejecutar SQL y coincidir con la base ---
    total = respuestas.get("¿cuántos casos hay en total?")
    if total is None:
        fallos.append("total: no hubo respuesta")
    else:
        if not total.get("sql"):
            fallos.append("total: no ejecuto ninguna consulta")
        if total.get("origen") != "sql":
            fallos.append(f"total: origen '{total.get('origen')}', se esperaba 'sql'")
        if total.get("numero") is None:
            fallos.append("total: no reporto numero")
        elif abs(float(total["numero"]) - esperados["total_casos"]) > 0.5:
            fallos.append(
                f"total: reporto {total['numero']} y la base tiene "
                f"{esperados['total_casos']}"
            )
        if total.get("unidad") != "casos":
            fallos.append(
                f"total: unidad '{total.get('unidad')}', se esperaba 'casos'"
            )

    # --- Barranquilla: el nombre se resuelve contra la base ---
    bq = respuestas.get("Cuántos hurtos a comercio hubo en Barranquilla en 2024?")
    if bq is None:
        fallos.append("Barranquilla: no hubo respuesta")
    else:
        esperado = esperados["hurtos_a_comercio_barranquilla_2024"]
        if bq.get("numero") is None:
            fallos.append("Barranquilla: no reporto numero")
        elif abs(float(bq["numero"]) - esperado) > 0.5:
            fallos.append(
                f"Barranquilla: reporto {bq['numero']} y la base tiene {esperado}"
            )
        if bq.get("unidad") != "casos":
            fallos.append(
                f"Barranquilla: unidad '{bq.get('unidad')}', se esperaba 'casos'"
            )

    # --- hurtos a personas en 2024 ---
    hp = respuestas.get("Cuántos casos de hurto a personas hubo en 2024?")
    if hp is not None and hp.get("numero") is not None:
        esperado = esperados["hurtos_a_personas_2024"]
        if abs(float(hp["numero"]) - esperado) > 0.5:
            fallos.append(
                f"hurtos a personas 2024: reporto {hp['numero']} y la base tiene {esperado}"
            )

    # --- grams: la unidad es gramos y la cifra sale de SQL ---
    gramos = respuestas.get("Cuántos gramos de estupefacientes se incautaron en 2024?")
    if gramos is None:
        fallos.append("gramos: no hubo respuesta")
    else:
        if gramos.get("unidad") != "gramos":
            fallos.append(
                f"gramos: unidad '{gramos.get('unidad')}', se esperaba 'gramos'"
            )
        if gramos.get("numero") is None:
            fallos.append("gramos: no reporto numero")
        elif abs(float(gramos["numero"]) - esperados["gramos_2024"]) > 0.5:
            fallos.append(
                f"gramos: reporto {gramos['numero']} y la base tiene "
                f"{esperados['gramos_2024']}"
            )

    # --- COUNT(*): la unidad es registros ---
    registros = respuestas.get("Cuántos registros hay en la base?")
    if registros is None:
        fallos.append("registros: no hubo respuesta")
    else:
        if registros.get("unidad") != "registros":
            fallos.append(
                f"registros: unidad '{registros.get('unidad')}', se esperaba 'registros'"
            )
        if registros.get("numero") is None:
            fallos.append("registros: no reporto numero")
        elif abs(float(registros["numero"]) - esperados["total_registros"]) > 0.5:
            fallos.append(
                f"registros: reporto {registros['numero']} y la base tiene "
                f"{esperados['total_registros']}"
            )

    # --- delito inexistente: no puede inventar numero ---
    inexistente = respuestas.get(
        "Cuántos casos de robo de Seminaritrifugo happened in 2024?"
    )
    if inexistente is not None and inexistente.get("numero") is not None:
        fallos.append(
            f"delito inexistente: reporto {inexistente['numero']} y no deberia"
        )

    # --- ninguna respuesta puede traer una cifra que no sea de su consulta ---
    fallos.extend(_verificar_cifras(respuestas))

    # --- pregunta que no se entiende: no hay cifra, y se sugieren ejemplos ---
    no_entendida = respuestas.get("Cuántos kilómetros se recorrieron en 2024?")
    if no_entendida is None:
        fallos.append("no entendido: no hubo respuesta")
    else:
        if no_entendida.get("numero") is not None:
            fallos.append(
                f"no entendido: reporto {no_entendida['numero']} y no deberia"
            )
        if no_entendida.get("sql"):
            fallos.append("no entendido: ejecuto una consulta y no debia")
        texto = no_entendida.get("respuesta", "")
        if not _sin_cifras(texto):
            fallos.append("no entendido: la respuesta tiene cifras")
        if "ejemplo" not in texto.lower() and "preguntarme" not in texto.lower():
            fallos.append("no entendido: no sugiere ejemplos de pregunta")

    return fallos


def main() -> int:
    print("=" * 78)
    print("ESPERADOS CALCULADOS CON SQL SOBRE", CSV.name)
    print("=" * 78)
    esperados = esperados_con_sql()
    for clave, valor in esperados.items():
        print(f"  {clave:<40} {valor}")

    print()
    print("=" * 78)
    print("PREGUNTAS AL BACKEND")
    print("=" * 78)

    respuestas: dict[str, dict] = {}
    fallos_http = 0
    for i, pregunta in enumerate(PREGUNTAS, 1):
        print("=" * 78)
        print(f"PREGUNTA {i}: {pregunta}")
        print("=" * 78)
        try:
            d = preguntar(pregunta)
        except Exception as exc:  # noqa: BLE001
            fallos_http += 1
            print(f"  ERROR: {exc}")
            continue

        respuestas[pregunta] = d
        print(f"  respuesta : {d.get('respuesta')}")
        print(f"  numero    : {d.get('numero')}  ({d.get('unidad')})")
        print(f"  origen    : {d.get('origen')}   modo: {d.get('modo')}")
        print(f"  segundos  : {d.get('segundos')} (http {d.get('_http_segundos')})")
        print(f"  conceptos : {', '.join(d.get('conceptos_okf') or []) or '(ninguno)'}")
        print(f"  hash      : {str(d.get('hash_manifiesto'))[:16]}...")
        sql = d.get("sql") or ""
        if sql:
            print(f"  sql       : {sql[:300]}")
        if d.get("nota"):
            print(f"  nota      : {d['nota'][:160]}")
        print()

    print("=" * 78)
    print("VERIFICACION CONTRA LOS ESPERADOS DE SQL")
    print("=" * 78)
    fallos = verificar(respuestas, esperados) if not fallos_http else []
    if fallos_http:
        print(f"  {fallos_http} pregunta(s) no llegaron al backend.")
    if fallos:
        for fallo in fallos:
            print(f"  FALLA: {fallo}")
    else:
        print("  Todo cuadra con los valores calculados por SQL.")

    print()
    print(f"terminaron {len(PREGUNTAS)} preguntas, {fallos_http} con error, "
          f"{len(fallos)} con fallo de verificacion")
    return 1 if (fallos_http or fallos) else 0


if __name__ == "__main__":
    sys.exit(main())
