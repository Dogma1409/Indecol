# Indecol Chat

Chatbot que responde preguntas sobre los datos delictivos de Colombia
(SIEDCO 2020-2026) usando el **mismo** dataset que consume la web:
`DataBase/Delitos_final.csv` (4.362.104 registros, sin duplicados).

## Como funciona

1. Al arrancar **verifica la firma** del catalogo `chat/catalogo-okf/` (hashes
   de cada archivo + Ed25519 sobre el manifiesto) y revisa la anti-basura.
   Si algo falla, **el servidor no levanta** y dice por que.
2. Ante una pregunta, ubica la tematica, el delito y la metrica con el
   catalogo OKF. Al modelo solo se le mandan los conceptos relevantes, nunca
   todo el catalogo.
3. Si el total ya esta en el catalogo, responde desde ahi **sin tocar la base**.
4. Si hace falta detalle (municipio, mes, perfil), genera SQL y se ejecuta
   con DuckDB sobre `Delitos_final.csv`, en solo lectura.

La validacion del SQL es **en codigo**, no se confia en el modelo:

- Solo `SELECT` (o `WITH ... SELECT`).
- Una sola sentencia.
- `LIMIT` obligatorio.
- Timeout de 10 s.
- La columna `cantidad` esta **vetada**: mezcla gramos, casos, personas,
  victimas, vehiculos y armas. Solo se suman `casos` o `cantidad_incautada`.

## Configuracion

Copia `.env.example` a `.env` y rellena la clave:

```bash
cp chat/.env.example chat/.env
```

```ini
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=sk-or-v1-...
LLM_MODEL=openai/gpt-oss-120b
```

`chat/.env` esta en `.gitignore`: **nunca se sube**.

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
llama a ningun modelo y responde con el catalogo y consultas directas a la
base. La consola avisa:

```
AVISO: sin LLM_API_KEY -> modo stub (no se llamara a ningun modelo)
```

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
  "unidad": "registros",
  "sql": "SELECT SUM(CAST(casos AS DOUBLE)) AS total ...",
  "origen": "sql",
  "conceptos_okf": ["delitos/hurto-a-personas.md"],
  "hash_manifiesto": "262c519d07e1d471406362d6d0b9f07c...",
  "segundos": 0.02,
  "modelo": "openai/gpt-oss-120b",
  "modo": "stub"
}
```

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

**Ninguna de las dos opciones modifica `Delitos_final.csv` ni su ruta.**

## Variables de entorno

| Variable | Por defecto | Que hace |
|:---|:---|:---|
| `LLM_BASE_URL` | `https://openrouter.ai/api/v1` | URL del proveedor (compatible con OpenAI) |
| `LLM_API_KEY` | *(vacia)* | Clave. Vacia = modo stub |
| `LLM_MODEL` | `openai/gpt-oss-120b` | Modelo a consultar |
| `LLM_TIMEOUT` | `60` | Segundos de espera al proveedor |
| `LLM_MAX_TOKENS` | `1200` | Tokens maximos de la respuesta |
| `INDECOL_CATALOGO` | `chat/catalogo-okf` | Ruta del catalogo OKF firmado |
| `INDECOL_BASE` | `DataBase/Delitos_final.csv` | Ruta de la base (solo lectura) |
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

Hace las 5 preguntas de referencia contra el backend que este corriendo en
`127.0.0.1:8000` y muestra la respuesta, el numero, el SQL y el hash del
catalogo de cada una.
