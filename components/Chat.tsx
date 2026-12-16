"use client";

import { useEffect, useState, type FormEvent } from "react";
import { sendChat, GroqError } from "@/lib/groq";
import type { ChatMessage, LastMetrics, StoredSession, UsageTotals } from "@/lib/types";

const STORAGE_KEY = "groq-chat-session";
const EMPTY_USAGE: UsageTotals = { prompt: 0, completion: 0, total: 0 };

export default function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<UsageTotals>(EMPTY_USAGE);
  const [lastMetrics, setLastMetrics] = useState<LastMetrics | null>(null);
  // Evita que el primer render (vacío) pise lo guardado antes de cargarlo
  const [hydrated, setHydrated] = useState(false);

  // 1) Al montar: cargar la sesión desde localStorage.
  // localStorage solo existe en el navegador (no en el servidor de Next),
  // por eso se lee en un efecto y no al declarar el estado.
  /* eslint-disable react-hooks/set-state-in-effect -- sincronizar con un sistema externo (localStorage) al montar */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved: StoredSession = JSON.parse(raw);
        setMessages(saved.messages ?? []);
        setUsage(saved.usage ?? EMPTY_USAGE);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY); // dato corrupto: empezamos de cero
    }
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // 2) Cada vez que cambian mensajes o tokens: guardar
  useEffect(() => {
    if (!hydrated) return;
    const session: StoredSession = { messages, usage };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }, [messages, usage, hydrated]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading) return;

    // Historial completo + el mensaje nuevo (la API no recuerda turnos anteriores)
    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(history);
    setInput("");
    setError(null);
    setIsLoading(true);

    try {
      const { reply, usage: u, metrics } = await sendChat(history);
      setMessages([...history, { role: "assistant", content: reply }]);
      // Acumular usando el valor previo (forma funcional de setState)
      setUsage((prev) => ({
        prompt: prev.prompt + u.prompt_tokens,
        completion: prev.completion + u.completion_tokens,
        total: prev.total + u.total_tokens,
      }));
      setLastMetrics(metrics);
    } catch (err) {
      setError(err instanceof GroqError ? err.message : "Ocurrió un error inesperado.");
    } finally {
      setIsLoading(false); // se apaga el "pensando…" pase lo que pase
    }
  }

  function clearConversation() {
    setMessages([]);
    setUsage(EMPTY_USAGE);
    setLastMetrics(null);
    setError(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  return (
    <div className="flex h-screen flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Zona de chat */}
      <main className="flex flex-1 flex-col">
        <header className="border-b border-slate-200 bg-white px-6 py-4">
          <h1 className="text-lg font-semibold">Habla con la Máquina</h1>
          <p className="text-sm text-slate-500">Prototipo de chat conectado a Groq</p>
        </header>

        <section className="flex-1 space-y-3 overflow-y-auto p-6" aria-live="polite">
          {messages.length === 0 && (
            <p className="text-center text-slate-400">Escribe un mensaje para empezar.</p>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${
                  m.role === "user"
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-800"
                }`}
              >
                <span className="mb-1 block text-xs font-semibold opacity-70">
                  {m.role === "user" ? "Tú" : "IA"}
                </span>
                {m.content}
              </div>
            </div>
          ))}

          {isLoading && <p className="text-sm italic text-slate-500">Pensando…</p>}

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
        </section>

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-slate-200 bg-white p-4">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escribe tu mensaje…"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Enviar
          </button>
        </form>
      </main>

      {/* Panel de métricas */}
      <aside className="w-full space-y-6 border-l border-slate-200 bg-white p-6 md:w-72">
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase text-slate-500">Tokens de la sesión</h2>
          <dl className="space-y-2 text-sm">
            <Stat label="Prompt (enviados)" value={usage.prompt} />
            <Stat label="Completado (recibidos)" value={usage.completion} />
            <Stat label="Total" value={usage.total} strong />
          </dl>
        </div>

        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase text-slate-500">Última respuesta</h2>
          {lastMetrics ? (
            <dl className="space-y-2 text-sm">
              <Stat label="Modelo" value={lastMetrics.model} />
              <Stat label="Tiempo de respuesta" value={`${lastMetrics.responseTimeMs} ms`} />
              <Stat label="Velocidad" value={`${lastMetrics.tokensPerSecond} tokens/s`} />
            </dl>
          ) : (
            <p className="text-sm text-slate-400">Aún sin datos.</p>
          )}
        </div>

        <button
          onClick={clearConversation}
          className="w-full rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
        >
          Borrar conversación
        </button>
      </aside>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string | number; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className={`text-right ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}
