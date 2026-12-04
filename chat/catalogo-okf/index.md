---
okf_version: "0.3"
title: Indecol - catalogos delictivos de Colombia
description: "Tematicas, delitos y metricas de los datos SIEDCO 2020-2026. Use it for questions about Colombian crime categories, totals and trends."
---
# Catalogos tematicos

Delitos de 9 tematicas con 4.410.301 registros,
de 2020 a 2026. Usa este catalogo para ubicar la tematica
y el delito de una pregunta; para el detalle usa SQL contra la base.

# Tematicas

* [CONTROL DE ARMAS, SUSTANCIAS Y CAPTURAS](tematicas/control-de-armas-sustancias-y-capturas.md) - 652.441 registros, 3 delitos, 1.448.310 casos.
* [DELITOS CONTRA BIENES Y RECURSOS](tematicas/delitos-contra-bienes-y-recursos.md) - 335.382 registros, 3 delitos, 684.701 casos.
* [DELITOS CONTRA LA VIDA E INTEGRIDAD](tematicas/delitos-contra-la-vida-e-integridad.md) - 1.289.221 registros, 6 delitos, 2.494.061 casos.
* [DELITOS INFORMATICOS Y PROPIEDAD INTELECTUAL](tematicas/delitos-informaticos-y-propiedad-intelectual.md) - 243.088 registros, 2 delitos, 422.879 casos.
* [GESTION Y FUNCION PUBLICA](tematicas/gestion-y-funcion-publica.md) - 104.153 registros, 2 delitos, 155.567 casos.
* [LIBERTAD, MOVILIDAD HUMANA Y SECUESTROS](tematicas/libertad-movilidad-humana-y-secuestros.md) - 3.076 registros, 4 delitos, 4.066 casos.
* [MODALIDADES DE HURTOS](tematicas/modalidades-de-hurtos.md) - 1.473.889 registros, 8 delitos, 2.870.015 casos.
* [PROTECCION AMBIENTAL Y ANIMAL](tematicas/proteccion-ambiental-y-animal.md) - 25.768 registros, 2 delitos, 29.561 casos.
* [VEHICULOS Y TRANSITO](tematicas/vehiculos-y-transito.md) - 283.283 registros, 4 delitos, 484.131 casos.

# Fuente

* [Base SIEDCO (hecho.csv)](fuente/hecho.md) - Columnas validas, reglas de suma y hash del archivo.

# Computaciones atestiguadas

* [Total nacional de casos](computaciones/total-casos.md) - Suma de `casos` sobre toda la base.
* [Total nacional de gramos incautados](computaciones/total-cantidad-incautada.md) - Suma de `cantidad_incautada`.
