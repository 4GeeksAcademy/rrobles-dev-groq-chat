// Un mensaje tal como lo espera la API de Groq (formato OpenAI)
export type Role = "user" | "assistant";

export interface ChatMessage {
  role: Role;
  content: string;
}

// Tokens acumulados durante toda la sesión
export interface UsageTotals {
  prompt: number;
  completion: number;
  total: number;
}

// Métricas de la última respuesta
export interface LastMetrics {
  model: string;
  responseTimeMs: number; // medido por nosotros en el navegador
  tokensPerSecond: number; // completion_tokens / completion_time (dato de Groq)
}

// Lo que guardamos en localStorage
export interface StoredSession {
  messages: ChatMessage[];
  usage: UsageTotals;
}
