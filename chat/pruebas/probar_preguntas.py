"""Prueba las 5 preguntas de la especificacion contra el backend en :8000.

Uso:  ../indecol_venv/bin/python scripts/probar_preguntas.py
"""
import json
import sys
import time
import urllib.request

PREGUNTAS = [
    "Cuántos casos de hurto a personas hubo en 2024?",
    "Cuántos hurtos a comercio hubo en Barranquilla en 2024?",
    "En qué mes hubo más casos de homicidios?",
    "Cuántos gramos de estupefacientes se incautaron en 2024?",
    "Cuántos casos de robo de-Semiticrifugo happened en 2024?",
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
    with urllib.request.urlopen(req, timeout=120) as r:
        datos = json.loads(r.read().decode("utf-8"))
    datos["_http_segundos"] = round(time.time() - inicio, 2)
    return datos


def main() -> int:
    fallos = 0
    for i, pregunta in enumerate(PREGUNTAS, 1):
        print("=" * 78)
        print(f"PREGUNTA {i}: {pregunta}")
        print("=" * 78)
        try:
            d = preguntar(pregunta)
        except Exception as exc:  # noqa: BLE001
            fallos += 1
            print(f"  ERROR: {exc}")
            continue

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
    print(f"terminaron {len(PREGUNTAS)} preguntas, {fallos} con error")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
