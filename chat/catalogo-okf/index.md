---
okf_version: "0.3"
title: Indecol - catalogos delictivos de Colombia
description: "Tematicas, delitos y metricas de los datos SIEDCO 2020-2026. Use it for questions about Colombian crime categories, totals and trends."
---
# Catalogos tematicos

Delitos de 9 tematicas con 4.362.104 registros,
de 2020 a 2026. Usa este catalogo para ubicar la tematica
y el delito de una pregunta; para el detalle usa SQL contra la base.

# Tematicas

* [CONTROL DE ARMAS, SUSTANCIAS Y CAPTURAS](tematicas/control-de-armas-sustancias-y-capturas.md) - 642.372 registros, 3 delitos, 1.431.122 casos.
* [DELITOS CONTRA BIENES Y RECURSOS](tematicas/delitos-contra-bienes-y-recursos.md) - 332.280 registros, 3 delitos, 679.654 casos.
* [DELITOS CONTRA LA VIDA E INTEGRIDAD](tematicas/delitos-contra-la-vida-e-integridad.md) - 1.275.130 registros, 6 delitos, 2.468.769 casos.
* [DELITOS INFORMATICOS Y PROPIEDAD INTELECTUAL](tematicas/delitos-informaticos-y-propiedad-intelectual.md) - 239.436 registros, 2 delitos, 415.842 casos.
* [GESTION Y FUNCION PUBLICA](tematicas/gestion-y-funcion-publica.md) - 102.612 registros, 2 delitos, 153.356 casos.
* [LIBERTAD, MOVILIDAD HUMANA Y SECUESTROS](tematicas/libertad-movilidad-humana-y-secuestros.md) - 3.005 registros, 4 delitos, 3.983 casos.
* [MODALIDADES DE HURTOS](tematicas/modalidades-de-hurtos.md) - 1.462.097 registros, 8 delitos, 2.846.393 casos.
* [PROTECCION AMBIENTAL Y ANIMAL](tematicas/proteccion-ambiental-y-animal.md) - 25.538 registros, 2 delitos, 29.297 casos.
* [VEHICULOS Y TRANSITO](tematicas/vehiculos-y-transito.md) - 279.634 registros, 4 delitos, 477.351 casos.

# Fuente

* [Base SIEDCO (hecho.csv)](fuente/hecho.md) - Columnas validas, reglas de suma y hash del archivo.

# Computaciones atestiguadas

* [Total nacional de casos](computaciones/total-casos.md) - Suma de `casos` sobre toda la base.
* [Total nacional de gramos incautados](computaciones/total-cantidad-incautada.md) - Suma de `cantidad_incautada`.
