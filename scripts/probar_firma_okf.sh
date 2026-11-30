#!/usr/bin/env bash
# Prueba de integridad del bundle OKF firmado.
#   1. verifica el bundle intacto      -> debe decir VALIDO
#   2. altera un byte de un archivo    -> debe decir FALLA
#   3. restaura el archivo             -> debe volver a VALIDO
#   4. agrega un archivo no listado    -> debe decir FALLA
#   5. lo borra                        -> debe volver a VALIDO
set -u
cd "$(dirname "$0")/.."
PY="${PYTHON:-python3}"
BUNDLE="chat/catalogo-okf"
VICTIM="$BUNDLE/delitos/hurto-a-personas.md"

run_verify () { $PY scripts/generar_catalogo_okf.py --verify 2>&1 | tail -5; }

echo "=============================================================="
echo "1) Bundle intacto -> debe ser VALIDO"
echo "=============================================================="
run_verify

echo
echo "=============================================================="
echo "2) Alterando 1 byte de $VICTIM -> debe FALLAR"
echo "=============================================================="
cp "$VICTIM" /tmp/victim.bak
$PY - <<'EOF'
import re
p = "chat/catalogo-okf/delitos/hurto-a-personas.md"
with open(p, "r+", encoding="utf-8") as f:
    t = f.read()
    # altera el valor REAL de x-indecol-total, sea cual sea
    nuevo, n = re.subn(r"^(x-indecol-total: )(\d+)$",
                       lambda m: m.group(1) + str(int(m.group(2)) + 1),
                       t, count=1, flags=re.M)
    if n == 0:
        raise SystemExit("  NO SE ENCONTRO x-indecol-total: el test no alteraria nada")
    f.seek(0); f.write(nuevo); f.truncate()
print("  (se incremento en 1 el valor de x-indecol-total)")
EOF
run_verify

echo
echo "=============================================================="
echo "3) Restaurando el archivo -> debe volver a VALIDO"
echo "=============================================================="
cp /tmp/victim.bak "$VICTIM"
run_verify

echo
echo "=============================================================="
echo "4) Agregando un archivo NO listado -> debe FALLAR"
echo "=============================================================="
echo "archivo inyectado" > "$BUNDLE/intruso.md"
run_verify
rm -f "$BUNDLE/intruso.md"

echo
echo "=============================================================="
echo "5) Borrando el intruso -> debe volver a VALIDO"
echo "=============================================================="
run_verify

echo
echo "=============================================================="
echo "6) Alterando el manifiesto (la firma) -> debe FALLAR"
echo "=============================================================="
cp "$BUNDLE/okf.manifest.json" /tmp/manifest.bak
$PY - <<'EOF'
import json
p = "chat/catalogo-okf/okf.manifest.json"
m = json.load(open(p, encoding="utf-8"))
m["bundle"]["file_count"] = 999
json.dump(m, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2, sort_keys=True)
print("  (se cambio file_count a 999)")
EOF
run_verify
cp /tmp/manifest.bak "$BUNDLE/okf.manifest.json"

echo
echo "=============================================================="
echo "7) Restaurado -> VALIDO"
echo "=============================================================="
run_verify
rm -f /tmp/victim.bak /tmp/manifest.bak
