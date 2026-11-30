---
type: Dataset
title: Base SIEDCO (hecho.csv)
description: Base de solo lectura con los hechos delictivos de Colombia 2020-2026.
tags: [indecol, siedco, fuente]
x-indecol-sha256: 9978ea9799f500141702d6a93fed0918786e4a869027f394fc2e7e61ef5f850b
x-indecol-bytes: 810610702
x-indecol-registros: 4362104
x-indecol-desde: 2020
x-indecol-hasta: 2026
sources: ["{'id': 'siedco', 'resource': '/DataBase/hecho.csv', 'title': 'hecho.csv (copia local, no versionada)'}"]
---
# Base SIEDCO

Archivo `DataBase/hecho.csv` con 4.362.104 registros y 34 delitos, de 2020 a 2026.

# Reglas de suma

| Columna | Uso | Unidad |
|:---|:---|:---|
| `casos` | **SI** — conteo de casos reportados | registros |
| `cantidad_incautada` | **SI** — peso incautado | gramos |
| `cantidad` | **NO** — nunca sumar | mezclada |

`cantidad` es una magnitud whose unidad depende de la fila: en el 95,35 % de las
filas vale lo mismo que `casos`, y en el resto vale lo mismo que
`cantidad_incautada`. Sumarla mezcla gramos con conteos de personas, victimas,
vehiculos y armas, y produce un numero sin significado.

# Columnas validas

| Columna | Descripcion |
|:---|:---|
| `tematica` | Categoria delictiva superior |
| `delito` | Delito dentro de la tematica |
| `año` | Anio del hecho (2020-2026) |
| `mes` | Mes del hecho, en mayusculas |
| `departamento` | Departamento |
| `codigo_dane` | Codigo DANE del municipio |
| `municipio` | Municipio |
| `edad` | Grupo de edad |
| `genero` | Genero |
| `zona` | Zona urbana o rural |
| `dia` | Dia de la semana |
| `descripcion_conducta` | Descripcion de la conducta |
| `casos` | **Metrica suma**: conteo de casos |
| `cantidad_incautada` | **Metrica suma**: peso incautado |
| `cantidad` | **No sumar** |
| `region` | Region natural |
| `clase_sitio`, `clase_bien`, `unidad`, `armas_medios`, `tipo_bien`, `vehiculo` | Atributos |

# Integridad

- sha256: `9978ea9799f500141702d6a93fed0918786e4a869027f394fc2e7e61ef5f850b`
- Bytes: 810.610.702
- Modificado: 2026-11-24T15:31-05:00

Este archivo NUNCA se sube al repositorio: vive en `.gitignore`.
