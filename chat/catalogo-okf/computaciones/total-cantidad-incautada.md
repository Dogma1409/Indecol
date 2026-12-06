---
type: Attested Computation
title: Total nacional de gramos incautados
description: Suma de la columna `cantidad_incautada` sobre toda la base SIEDCO.
tags: [indecol, siedco, computacion, cantidad_incautada]
runtime: duckdb
parameters: []
executor: { resource: /fuente/hecho.md, receipt: "['sql', 'total']" }
attester: { resource: /fuente/hecho.md }
generated: { by: scripts/generar_catalogo_okf.py, at: "2026-12-04T21:35:36Z" }
status: stable
x-indecol-metrica: cantidad_incautada
x-indecol-unidad: gramos
x-indecol-total: 5301113980.65
---
# Total nacional de gramos incautados

Suma de la columna `cantidad_incautada` sobre toda la base SIEDCO.

Valor: **5.301.113.980,65** gramos.

# Computation

```sql
SELECT SUM(CAST(cantidad_incautada AS DOUBLE)) AS total
FROM read_csv_auto('DataBase/hecho.csv', header=true, all_varchar=true)
WHERE TRUE
```

La consulta se ejecuta con DuckDB en modo solo lectura sobre `DataBase/hecho.csv`, que nunca se modifica.
