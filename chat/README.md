# Indecol Chat

Chatbot que responde preguntas sobre los datos delictivos de Colombia
(SIEDCO 2020-2026) usando el **mismo** dataset que consume la web:
`DataBase/hecho.csv` (4.410.301 registros, sin duplicados).

## La regla de oro

**Ninguna cifra sale de memoria, de textos fijos ni del catalogo.** Todo
numero que se reporta viene de una consulta SQL ejecutada **en ese momento**
con DuckDB sobre `DataBase/hecho.csv`.

El catalogo OKF se usa **solo como diccionario de conceptos**: que delito es,
que columna sumar, que sinonimos tiene, que metricas existen. Sus totales
precalculados (`x-indecol-total`, `x-indecol-registros`) **no** son la fuente
de ninguna respuesta: si un total esta en el catalogo, sirve de guia para
armar el SQL, y el SQL es el que produce la cifra.

Los totales precalculados se conservan en el bundle porque son metadatos
valiosos del catalogo (y su firma los cubre), pero el runtime del chat **no
los carga** para responder: `chat/catalogo.py` expone el delito con su nombre,
tematica, metrica, unidad, rango de anios y sinonimos, y nada mas.

## Como funciona

1. Al arrancar **verifica la firma** del catalogo `chat/catalogo-okf/` (hashes
   de cada archivo + Ed25519 sobre el manifiesto) y revisa la anti-basura.
   Si algo falla, **el servidor no levanta** y dice por que.
2. Ante una pregunta, el modelo decide si es **conversacion** o **datos**.
   - Conversacion (saludo, agradecimiento, "¿qué puedes hacer?", charla):
     responde breve y natural, **sin consulta y sin cifras**.
   - Datos: siempre se genera SQL, se ejecuta y se redacta la respuesta con
     el numero verificado. Si no hay resultado, se dice con naturalidad.
3. El **modelo propone** que se pregunta (metrica, delito, lugar, anio,
   desglose) y como redactarlo. **Nunca escribe el SQL ni una cifra.**
4. El **servidor resuelve los nombres** contra los valores DISTINCT reales de
   la columna en la base, arma el SQL con esos valores exactos y lo ejecuta:
   - `BARRANQUILLA` -> `BARRANQUILLA (CT)`
   - `HOMICIDIO` -> `HOMICIDIOS`
   - Si hay varias opciones, **pregunta cual** (y muestra el departamento de
     cada una: `ARMENIA` es Antioquia y `ARMENIA (CT)` es Quindio).
   - Si no hay ninguna, **lo dice sin inventar**.
5. La cifra que sale de la consulta se coloca en la frase del modelo. Si la
   frase trae alguna cifra que no es la de la consulta, **se descarta**: la
   respuesta se rehace con el dato verificado.

### Reparto de trabajo

| Decide | El modelo | El servidor |
|:---|:---|:---|
| Conversacion o datos | si | — |
| Metrica, desglose, limite | si | — |
| Los nombres | como los dijo la persona | los resuelve contra la base |
| La consulta | — | la arma y la ejecuta |
| La cifra | — | sale de la fila que devolvio la consulta |
| La unidad | — | sale de la metrica que se sumo |
| La frase | plantilla con marcadores | sustituye la cifra verificada |

### Unidades

La unidad se deriva de la metrica que se **`SUM`** de verdad, no de lo que
diga la prosa:

| Consulta | Unidad |
|:---|:---|
| `SUM(CAST(casos AS DOUBLE))` | casos |
| `COUNT(*)` | registros |
| `SUM(CAST(cantidad_incautada AS DOUBLE))` | gramos |

La columna `cantidad` esta **vetada**: mezcla gramos, casos, personas,
victimas, vehiculos y armas.

### Sin memoria

El chat **no aprende ni guarda**: no hay cache de respuestas, no hay memoria
que reemplace la consulta y no se escribe nada en el catalogo. Cada pregunta
de datos vuelve a consultar la base. Un total guardado en cache es una cifra
que envejece sin que nadie lo note.

La validacion del SQL es **en codigo**, no se confia en el modelo:

- Solo `SELECT` (o `WITH ... SELECT`).
- Una sola sentencia.
- `LIMIT` obligatorio.
- Timeout de 10 s.
- La columna `cantidad` esta **vetada**: mezcla gramos, casos, personas,
  victimas, vehiculos y armas. Solo se suman `casos` o `cantidad_incautada`.

## Configuracion

### Desplegar con Gemini (2 pasos)

1. Pega tu clave de Google AI Studio en `LLM_API_KEY`.
2. Renombra `chat/.env.example` a `chat/.env`.

```bash
cp chat/.env.example chat/.env
```

Eso es todo. El `.env` ya trae la URL base de Gemini y el modelo, asi que
queda asi:

```ini
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
LLM_API_KEY=pega_aqui_tu_api_key
LLM_MODEL=gemini-3.8-flash
```

`chat/.env` esta en `.gitignore`: **nunca se sube**.

> Nota sobre el modelo: `gemini-2.5-flash` quedo obsoleto el 1 de diciembre
> de 2026 y ahora las peticiones se redirigen a `gemini-3.5-flash-lite`.
> Google recomienda `gemini-3.8-flash` para proyectos nuevos.

> Nota sobre `LLM_MAX_TOKENS` y `LLM_REASONING_EFFORT`: en Gemini el limite
> de tokens de salida **incluye** los tokens de pensamiento. Con `low` y
> 4000 tokens hay sitio para el razonamiento y para la respuesta; si se
> queda corto, el modelo responde con `finish_reason: length` y sin texto.

### Con OpenRouter

El `.env` tambien acepta cualquier proveedor compatible con OpenAI:

```ini
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=sk-or-v1-...
LLM_MODEL=openai/gpt-oss-120b
```

> Nota sobre el modelo: el slug `openai/gpt-oss-120b:free` ya no existe en
> OpenRouter (responde 404: "This model is unavailable for free"). El
> proveedor indica usar `openai/gpt-oss-120b`, que es el mismo modelo sin
> el flag `:free` y consume credito de la cuenta.

### Con Ollama en local

Basta cambiar dos valores, sin instalar nada mas:

```ini
LLM_BASE_URL=http://localhost:11434/v1
LLM_MODEL=llama3.1
LLM_API_KEY=ollama
```

Ollama acepta cualquier clave: se pone `ollama` como marcador.

### Modo stub

Si `LLM_API_KEY` esta vacia, el servidor **arranca igual** en modo stub: no
llama a ningun modelo. La consola avisa:

```
AVISO: sin LLM_API_KEY -> modo stub (no se llamara a ningun modelo)
```

En ese modo:

- La intencion se decide por palabras (pide cifras / no pide cifras).
- La consulta se arma con plantillas, usando el catalogo como diccionario.
- La frase se compone en el servidor con los filtros ya resueltos.
- Si no se entiende la pregunta, se dice y se sugieren ejemplos.
- **Nunca** se recurre a un total del catalogo para rellenar el hueco.

Es util para probar la web sin gastar cuota.

### Si el proveedor responde 429

Los planes gratuitos de OpenRouter tienen limite por minuto. El backend
responde con un mensaje claro en vez de un error 500:

> Limite de consultas alcanzado, intenta mas tarde.

## Instalar y arrancar

### Windows

```bat
cd chat
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
py -m uvicorn servidor:app --host 127.0.0.1 --port 8000
```

### WSL (Linux)

```bash
cd chat
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 -m uvicorn servidor:app --host 127.0.0.1 --port 8000
```

El servidor debe arrancarse **desde la carpeta `chat/`** para que encuentre
el catalogo y la base. Si prefieres arrancarlo desde la raiz del proyecto:

```bash
py -m uvicorn chat.servidor:app --app-dir chat --host 127.0.0.1 --port 8000
```

## Endpoints

| Metodo | Ruta | Que hace |
|:---|:---|:---|
| `POST` | `/preguntar` | `{"pregunta": "..."}` -> respuesta, numero, sql, conceptos, hash |
| `GET` | `/salud` | Estado del catalogo (firma, key_id, hash) y del modelo (stub o real) |
| `GET` | `/` | Informacion basica |

### Ejemplo

```bash
curl -s http://127.0.0.1:8000/preguntar \
  -H "Content-Type: application/json" \
  -d '{"pregunta":"¿Cuántos casos de hurto a personas hubo en 2024?"}' | python3 -m json.tool
```

```json
{
  "respuesta": "En 2024 hubo 316.172 casos de hurto a personas.",
  "numero": 316172,
  "unidad": "casos",
  "sql": "SELECT SUM(CAST(casos AS DOUBLE)) AS total FROM hechos WHERE delito = 'HURTO A PERSONAS' AND CAST(\"año\" AS VARCHAR) = '2024' LIMIT 1",
  "origen": "sql",
  "conceptos_okf": ["delitos/hurto-a-personas.md"],
  "hash_manifiesto": "262c519d07e1d471406362d6d0b9f07c...",
  "segundos": 0.02,
  "modelo": "openai/gpt-oss-120b",
  "modo": "stub"
}
```

El campo `sql` siempre viene con la consulta que produjo la cifra: si no hay
`sql`, no hay cifra, y la respuesta es conversacional.

## Conectar con la web

La burbuja del chat llama a `http://localhost:8000/preguntar`. El CORS esta
limitado a `localhost` y `127.0.0.1` (Live Server usa el puerto 5500).

Si el backend no esta corriendo, la burbuja avisa con un mensaje amable.

## Rendimiento

Medido en este proyecto (DuckDB 2.0.1):

| Modo | Consulta | Tiempo |
|:---|:---|---:|
| Leyendo el CSV del disco | suma simple | 2,5 - 2,9 s |
| Tabla en memoria (cargada al arrancar) | suma simple | 0,01 - 0,07 s |

Por defecto el servidor carga la base en memoria al arrancar (4 s, ~1,7 GB de
RAM) porque 2,7 s por pregunta se nota en la web. Para leer siempre del disco:

```ini
INDECOL_EN_MEMORIA=0
```

**Ninguna de las dos opciones modifica `hecho.csv` ni su ruta.**

## Variables de entorno

| Variable | Por defecto | Que hace |
|:---|:---|:---|
| `LLM_BASE_URL` | `https://openrouter.ai/api/v1` | URL del proveedor (compatible con OpenAI) |
| `LLM_API_KEY` | *(vacia)* | Clave. Vacia = modo stub |
| `LLM_MODEL` | `openai/gpt-oss-120b` | Modelo a consultar |
| `LLM_TIMEOUT` | `60` | Segundos de espera al proveedor |
| `LLM_MAX_TOKENS` | `1200` | Tokens maximos de la respuesta (en Gemini incluyen los de pensamiento) |
| `LLM_REASONING_EFFORT` | *(vacia)* | Esfuerzo de razonamiento: `minimal`, `low`, `medium`, `high`. Vacia = no se envia |
| `INDECOL_CATALOGO` | `chat/catalogo-okf` | Ruta del catalogo OKF firmado |
| `INDECOL_BASE` | `DataBase/hecho.csv` | Ruta de la base (solo lectura) |
| `INDECOL_EN_MEMORIA` | `1` | Cargar la base en memoria al arrancar |

## Regenerar el catalogo

```bash
python scripts/generar_catalogo_okf.py      # genera y firma
python scripts/generar_catalogo_okf.py --verify   # verifica la firma
bash scripts/probar_firma_okf.sh             # prueba de alteracion
```

La llave privada esta en `chat/keys/` y **nunca se sube** (`.gitignore`).

## Hook anti-basura (pre-commit)

Bloquea el commit si los archivos en stage traen caracteres CJK, cirilicos,
arabes, hebreos o emojis que no son del sitio. Se instala asi:

```bash
cp scripts/pre-commit-anti-basura.sh .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

El hook vive en `.git/hooks/`, que **no se versiona**: por eso el original esta
en `scripts/` para poder compartirlo. Para probarlo sin commitear nada:

```bash
sh scripts/pre-commit-anti-basura.sh
```

Los simbolos tipograficos que el sitio usa a proposito (flechas, comillas
angulares, raya, grado, `×`, `º`...) estan en la lista blanca; lo que se
bloquea es la basura real.

## Pruebas

```bash
indecol_venv/bin/python chat/pruebas/probar_preguntas.py
```

Hace las 8 preguntas de referencia contra el backend que este corriendo en
`127.0.0.1:8000` y muestra la respuesta, el numero, el SQL y el hash del
catalogo de cada una.

Los valores esperados **no estan escritos a mano**: la prueba los calcula con
SQL sobre `DataBase/hecho.csv`, con DuckDB. Si el chat responde otra cosa, es
que invento la cifra. Ademas comprueba que ninguna respuesta traiga una cifra
que no salga de su propia consulta (salvo las que la persona escribio en la
pregunta, como el ano).
