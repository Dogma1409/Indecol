---
type: Attested Computation
title: Total nacional de casos
description: Suma de la columna `casos` sobre toda la base SIEDCO.
tags: [indecol, siedco, computacion, casos]
runtime: duckdb
parameters: []
executor: { resource: /fuente/hecho.md, receipt: "['sql', 'total']" }
attester: { resource: /fuente/hecho.md }
generated: { by: scripts/generar_catalogo_okf.py, at: "2026-12-04T21:35:36Z" }
status: stable
x-indecol-metrica: casos
x-indecol-unidad: casos
x-indecol-total: 8593291
---
# Total nacional de casos

Suma de la columna `casos` sobre toda la base SIEDCO.

Valor: **8.593.291** casos.

# Computation

```sql
SELECT SUM(CAST(casos AS DOUBLE)) AS total
FROM read_csv_auto('DataBase/hecho.csv', header=true, all_varchar=true)
WHERE TRUE
```

La consulta se ejecuta con DuckDB en modo solo lectura sobre `DataBase/hecho.csv`, que nunca se modifica.
