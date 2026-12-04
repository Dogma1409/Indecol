---
type: Dataset
title: Base SIEDCO (hecho.csv)
description: Base de solo lectura con los hechos delictivos de Colombia 2020-2026.
tags: [indecol, siedco, fuente]
x-indecol-sha256: 11d7bcbcdd9717362c36340b98070c5207581d9afd2dbca8644bbc178017e4ca
x-indecol-bytes: 819749545
x-indecol-registros: 4410301
x-indecol-desde: 2020
x-indecol-hasta: 2026
sources: ["{'id': 'siedco', 'resource': '/DataBase/hecho.csv', 'title': 'hecho.csv (copia local, no versionada)'}"]
---
# Base SIEDCO

Archivo `DataBase/hecho.csv` con 4.410.301 registros y 34 delitos, de 2020 a 2026.

# Reglas de suma

| Columna | Uso | Unidad |
|:---|:---|:---|
| `casos` | **SI** — conteo de casos reportados | casos |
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

- sha256: `11d7bcbcdd9717362c36340b98070c5207581d9afd2dbca8644bbc178017e4ca`
- Bytes: 819.749.545
- Modificado: 2026-12-04T16:17-05:00

Este archivo NUNCA se sube al repositorio: vive en `.gitignore`.
