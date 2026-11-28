---
type: Attested Computation
title: Total nacional de casos
description: Suma de la columna `casos` sobre toda la base SIEDCO.
tags: [indecol, siedco, computacion, casos]
runtime: duckdb
parameters: []
executor: { resource: /fuente/hecho.md, receipt: "['sql', 'total']" }
attester: { resource: /fuente/hecho.md }
generated: { by: scripts/generar_catalogo_okf.py, at: "2026-11-28T16:19:53Z" }
status: stable
x-indecol-metrica: casos
x-indecol-unidad: registros
x-indecol-total: 8505767
---
# Total nacional de casos

Suma de la columna `casos` sobre toda la base SIEDCO.

Valor: **8.505.767** registros.

# Computation

```sql
SELECT SUM(CAST(casos AS DOUBLE)) AS total
FROM read_csv_auto('DataBase/hecho.csv', header=true, all_varchar=true)
WHERE TRUE
```

La consulta se ejecuta con DuckDB en modo solo lectura sobre `DataBase/hecho.csv`, que nunca se modifica.
