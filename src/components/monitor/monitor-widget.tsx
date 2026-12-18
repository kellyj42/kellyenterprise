"use client";

import { useState } from "react";
import { LoaderCircle, MessageCircle, Send, Sparkles, X } from "lucide-react";

interface MonitorMessage {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_QUESTIONS = [
  "How did the business do today?",
  "Which items are low in stock?",
  "How much do I owe suppliers?",
  "Is a cash session open?",
];

export function MonitorWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<MonitorMessage[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(message: string) {
    const content = message.trim();
    if (!content || pending) return;

    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setInput("");
    setError("");
    setPending(true);

    try {
      const response = await fetch("/api/monitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-12) }),
      });
      const result = (await response.json()) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !result.answer) {
        setError(result.error || "The assistant could not answer. Please try again.");
        return;
      }

      setMessages([
        ...nextMessages,
        { role: "assistant", content: result.answer },
      ]);
    } catch {
      setError("Connection problem. Check your internet and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="K.E. Monitor assistant"
          className="flex h-[min(34rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between bg-gray-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-gray-900">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold">K.E. Monitor</h2>
                <p className="text-[11px] text-gray-300">Business assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close K.E. Monitor"
              className="rounded-lg p-2 text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto bg-gray-50 p-4"
          >
            {messages.length === 0 ? (
              <div>
                <div className="rounded-2xl rounded-tl-sm border border-gray-200 bg-white p-3 text-sm leading-5 text-gray-700">
                  Hi! I can help you understand your sales, stock, supplier
                  balances, production, and cash session. I only read data; I
                  cannot make changes.
                </div>
                <div className="mt-4 space-y-2">
                  {SUGGESTED_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      disabled={pending}
                      onClick={() => void sendMessage(question)}
                      className="block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-left text-xs font-medium text-gray-700 transition hover:border-amber-300 hover:bg-amber-50 disabled:opacity-50"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-sm leading-5 ${
                    message.role === "user"
                      ? "ml-auto rounded-tr-sm bg-amber-500 text-white"
                      : "rounded-tl-sm border border-gray-200 bg-white text-gray-700"
                  }`}
                >
                  {message.content}
                </div>
              ))
            )}
            {pending && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Checking business data…
              </div>
            )}
            {error && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {error}
              </p>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-end gap-2 border-t border-gray-200 bg-white p-3"
          >
            <label className="sr-only" htmlFor="monitor-message">
              Ask K.E. Monitor
            </label>
            <textarea
              id="monitor-message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={3000}
              rows={2}
              placeholder="Ask about your business…"
              className="max-h-28 min-h-10 flex-1 resize-y rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={pending || !input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-amber-600 focus:outline-none focus:ring-4 focus:ring-amber-400/40"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span>{open ? "Close assistant" : "Ask K.E. Monitor"}</span>
      </button>
    </div>
  );
}
