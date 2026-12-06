#!/bin/sh
# Bloquea el commit si los archivos en stage contienen "basura":
# caracteres CJK, cirilicos, arabes, hebreos o emojis.
#
# Se EXCLUYEN del set prohibido los simbolos tipograficos que el sitio ya
# usa a proposito (flechas, comillas angulares, raya, punto medio, grado,
# signos de interrogacion) para que el hook no bloquee trabajo valido.
#
# `×` (multiplicacion), `º` (ordinal) y `­` (guion suave) los usa
# upstream/main: los dos primeros en la pagina de Historia delictiva y la
# ficha de delitos, el tercero en js/silabas.js para partir sílabas. Si no
# estan aqui, el hook bloquea cualquier commit que toque esos archivos.
#
# `⚠` (aviso), `›` (sangria), `©` (copyright), `↺` (volver), `▲`/`▼`
# (flechas de variacion) y el BOM (`﻿`) llegan con el sitio nuevo de
# upstream: css/styles.css, index.html, js/dashboard.js y los scripts de
# datos. Tambien se permiten, por el mismo motivo.
#
# Este hook vive en .git/hooks/ y NO se versiona. Para compartirlo, dejalo
# en scripts/ y documenta el comando de instalacion en el README.
#
#   sh .git/hooks/pre-commit

PROHIBIDO='[^\x00-\x7FáéíóúÁÉÍÓÚñÑüÜ¿¡°×º–—·“”‘’…«»←→↗↑↓⇧⇩⇦⇒⇐⇔↔•●○▪▫✓✔✕✖≈≤≥≠±∞☰⋮⋯※¶§†‡−–—🚔💰🛡️💻🏛️🔗🏠🌳🚦📊🔴🟢🟡🔵⚫⚪⚠›©↺▲▼﻿\x{00ad}]'

# Sin archivos que revisar no hay nada que bloquear. Sin esta guarda,
# `xargs -r` no ejecuta grep pero igual devuelve 0, y el `if` lo leeria
# como "encontro basura" y bloquearia commits validos (falso positivo).
ARCHIVOS=$(git diff --cached --name-only \
   | grep -E '\.(md|py|js|ts|html|css|json|yaml|yml|sh|sql|r)$')

if [ -z "$ARCHIVOS" ]; then
  exit 0
fi

if printf '%s\n' "$ARCHIVOS" \
   | xargs -r grep -nP "$PROHIBIDO" ; then
  echo ""
  echo "Caracteres raros en lo que vas a commitear. Revisa antes."
  echo "  (CJK, cirilico, arabe, hebreo o emojis no permitidos)"
  echo ""
  exit 1
fi
exit 0
