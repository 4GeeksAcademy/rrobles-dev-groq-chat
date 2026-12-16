# Habla con la Máquina — Chat con la API de Groq

Prototipo de interfaz de chat en **Next.js + React** que conversa con un modelo de lenguaje a través de la API de **Groq**, usando `fetch` (sin SDK), y muestra el consumo de tokens y las métricas de cada respuesta.

## Funcionalidades (v1.0.0)

- Chat con historial: mensajes del usuario y de la IA diferenciados.
- Se envía el **historial completo** en cada llamada (la API es stateless).
- Indicador "Pensando…" mientras se espera la respuesta (`async/await` + `useState`).
- Errores de la API (401, 404, 429, 5xx, sin conexión) mostrados con mensajes legibles.
- Panel de tokens acumulados de la sesión: prompt, completado y total (objeto `usage`).
- Métricas de la última respuesta: modelo, tiempo de respuesta y tokens por segundo.
- Persistencia en `localStorage`: la conversación sobrevive a una recarga.
- Botón "Borrar conversación".

## Cómo correrlo

```bash
npm install
cp .env.example .env.local   # y pega tu API Key de https://console.groq.com/keys
npm run dev                  # http://localhost:3000
```
## Modelo

Se usa `qwen/qwen3.8-27b`. El enunciado pedía `qwen/qwen3.6-27b`, que ya no está disponible en Groq (devuelve 404); la 3.8 es la versión vigente del mismo modelo. Se puede cambiar sin tocar el código con la variable `NEXT_PUBLIC_GROQ_MODEL` en `.env.local`.

## Estructura

```
app/page.tsx         → monta el componente Chat
components/Chat.tsx  → estado, persistencia e interfaz
lib/groq.ts          → llamada fetch a Groq y manejo de errores
lib/types.ts         → tipos de mensajes, tokens y métricas
```

## Seguridad: aviso importante

El enunciado pide `NEXT_PUBLIC_GROQ_API_KEY`. Todo lo que empieza con `NEXT_PUBLIC_` **queda dentro del JavaScript que se envía al navegador**, así que cualquier persona puede ver la clave en DevTools. Sirve para un prototipo local, pero **no hay que desplegarlo en público así**.

## Roadmap

- v1.1: mover la llamada a un Route Handler (`app/api/chat/route.ts`) para que la clave quede en el servidor.
- v1.2: respuestas en streaming (`stream: true`).
- v1.3: renderizar markdown en las respuestas de la IA.
