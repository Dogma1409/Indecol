# Actualizar la base de delitos

La base de delitos se arma con las "sábanas de datos" que publica la
Policía Nacional en el portal SIEDCO:

<https://portalsiedco.policia.gov.co:4443/extensions/PortalPublico/index.html>

El portal es una aplicación Qlik Sense: no hay una URL por delito, hay un
selector de temática, uno de año y un botón **Sabana de datos**. Los tres
pasos de abajo reproducen ese camino.

## 1. Explorar el portal (una vez)

```sh
python scripts/explorar_portal_siedco.py --refrescar
```

Deja `scripts/fuentes_siedco.json` con las 34 temáticas, los años
disponibles y, para cada una, el **valor real** del campo `Delito` en la
app Qlik. Ese valor no es el texto del selector y a veces el portal lo
tiene mal escrito en su propio JavaScript, así que se lee en vivo.

Sin `--refrescar` usa el JSON guardado.

## 2. Descargar las sábanas

```sh
python scripts/descargar_sabana_siedco.py "Hurto a motocicletas" 2025
python scripts/descargar_sabana_siedco.py --muestra      # las 3 de prueba
```

Cada descarga replica el camino del navegador: elige temática, elige año,
pulsa "Sabana de datos". Sale un XLSX por temática y año en
`DataBase/crudo/AAAA-MM/`.

Opciones: `--salida CARPETA`, `--pausa SEGUNDOS`.

Dos cosas que hay que saber:

- El servidor no se debe abusar: el script va **una descarga a la vez** y
  espera unos segundos entre una y otra.
- La exportación la genera el servidor. Si el archivo llega con
  1.048.576 filas (el límite de Excel) **viene truncado**; el script lo
  avisa.

## 3. Consolidar y comparar

```sh
python scripts/consolidar_siedco.py --solo-validar   # compara, no escribe
python scripts/consolidar_siedco.py                   # escribe la base
```

`--solo-validar` deja las sábanas, las consolida en memoria y las compara
con `DataBase/hecho.csv`: registros, suma de casos, suma de
`cantidad_incautada` y valores únicos por columna, por delito y año.
No escribe nada.

Sin esa opción escribe:

- `DataBase/Delitos.csv` — 23 columnas (las 22 de `hecho.csv` más
  `es_duplicado`)
- `DataBase/hecho.csv` — 22 columnas, sin las filas duplicadas

Con `--destino CARPETA` los dos archivos se escriben en otra carpeta, para
poder probar la escritura sin tocar la base de verdad.

Aborta sin escribir nada si algún XLSX llega truncado o trae años
distintos de los pedidos.

## Reglas que aplica el consolidador

Todo está medido contra la base actual, no inventado:

| Qué | Regla |
|---|---|
| Texto | sin espacios sobrantes, en mayúsculas y sin tildes |
| Equivalencias | se resuelven contra los valores únicos de `hecho.csv` (`BOGOTA` → `BOGOTA D.C`, `lun.` → `LUNES`, código DANE de 8 a 5 dígitos, `-` → `NO REPORTADO`, `NO DEFINIDO` → `NO REPORTADO`) |
| `NO REPORTADO` | `SAN ANDRES (CT)` → `SAN ANDRES` / `INSULAR`; el resto → `NORTE DE SANTANDER` / `ANDINA` |
| Columnas que la sabana no trae | se rellenan con el valor constante que tiene hoy la base para ese delito |
| `Tipo Bien` / `Clase Bien` | van a la columna donde la base los tiene para ese delito: `tipo_bien`, `clase_bien` o `vehiculo` |
| Agregación | la sabana ya viene agregada (cada fila es un grupo de registros), así que no se re-agrupa: `casos` = la `Cantidad` de esa fila |
| Redondeo | los gramos llegan con error de coma flotante (`54.09999999999999`); se redondean a 6 decimales, como los tiene la base |
| Incautación de estupefacientes | `casos` = 0, `cantidad` = `cantidad_incautada` = gramos, `unidad` = `GRAMO` |
| Duplicados | `es_duplicado` = `1` si el registro ya se vio con las mismas 22 columnas. El portal trae algunos repetidos y la base deja una sola copia |

### Pendiente conocido

En la incautación de estupefacientes, `casos` va en 0 y los gramos van en
`cantidad_incautada`, tal como está hoy en la base. No se corrige: queda
pendiente decidir si `casos` debe contar los registros de incautación
(todo lo demás lo cuenta) o seguir en 0.

## Notas

- `DataBase/` no se sube a git (está en `.gitignore`): ni los XLSX, ni
  `hecho.csv`, ni `Delitos.csv`.
- La llave de firma (`chat/keys/*.key`) y `chat/.env` tampoco.
- Para firmar el catálogo OKF hace falta la llave: en el PC del proyecto,
  `python scripts/generar_catalogo_okf.py` y `sh scripts/probar_firma_okf.sh`.
