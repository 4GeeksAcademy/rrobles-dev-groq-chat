import type { ChatMessage } from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// El brief pedía qwen/qwen3.6-27b; Groq lo reemplazó por la versión 3.8
export const GROQ_MODEL =
  process.env.NEXT_PUBLIC_GROQ_MODEL ?? "qwen/qwen3.8-27b";

// Forma (parcial) de la respuesta de Groq: solo lo que usamos
interface GroqResponse {
  model: string;
  choices: { message: { role: "assistant"; content: string } }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    completion_time?: number; // en segundos
  };
}

// Error propio: lleva un mensaje legible para mostrar en la interfaz
export class GroqError extends Error {}

// Traduce el código HTTP a un mensaje que entienda cualquier usuario
function friendlyError(status: number): string {
  if (status === 401) return "La API Key no es válida o falta. Revisa tu archivo .env.local.";
  if (status === 404) return "El modelo no está disponible en Groq. Revisa el nombre del modelo.";
  if (status === 429) return "Se alcanzó el límite de uso del plan gratuito. Espera un momento y reintenta.";
  if (status >= 500) return "Groq tiene problemas en este momento. Intenta de nuevo en unos minutos.";
  return `No se pudo obtener respuesta (error ${status}).`;
}

// Los modelos Qwen3 pueden "pensar en voz alta" dentro de <think>…</think>; no lo mostramos
function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

/**
 * Envía TODO el historial a Groq. La API es stateless: no recuerda nada,
 * así que el contexto de la conversación lo mantenemos nosotros en el cliente.
 */
export async function sendChat(messages: ChatMessage[]) {
  const apiKey = process.env.NEXT_PUBLIC_GROQ_API_KEY;
  if (!apiKey) {
    throw new GroqError("Falta NEXT_PUBLIC_GROQ_API_KEY en .env.local.");
  }

  const start = performance.now();

  let res: Response;
  try {
    res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: GROQ_MODEL, messages }),
    });
  } catch {
    // fetch solo lanza error si no hubo respuesta (sin internet, CORS, DNS…)
    throw new GroqError("No hay conexión con Groq. Revisa tu internet.");
  }

  // fetch NO lanza error con 4xx/5xx: hay que revisar res.ok a mano
  if (!res.ok) {
    throw new GroqError(friendlyError(res.status));
  }

  const data: GroqResponse = await res.json();
  const responseTimeMs = Math.round(performance.now() - start);

  const { usage } = data;
  const tokensPerSecond = usage.completion_time
    ? Math.round(usage.completion_tokens / usage.completion_time)
    : 0;

  return {
    reply: stripThinking(data.choices[0]?.message.content ?? ""),
    usage,
    metrics: { model: data.model, responseTimeMs, tokensPerSecond },
  };
}
