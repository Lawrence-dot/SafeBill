import { useEffect, useRef, useState } from 'react';
import { aiApi, type ChatTurn } from '../../api/ai';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  model?: string;
}

const SUGGESTIONS = [
  'How much have I received in payments?',
  'What is my outstanding balance?',
  'Show my pending invoices.',
  'Which invoices have been paid?',
  'Give me an overview of my financial activities.',
  'Explain my payment history.',
];

export function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the latest message
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isPending]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isPending) return;

    // Build history from current state BEFORE adding the new user message
    const history: ChatTurn[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setError(null);
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setIsPending(true);

    try {
      const response = await aiApi.chat(trimmed, history);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: response.reply,
          model: response.model,
        },
      ]);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      let message = 'The assistant is unavailable. Try again shortly.';
      if (status === 401) message = 'Your session expired. Sign in again.';
      else if (status === 502 || status === 503) message = 'AI service is temporarily down.';
      else if (status === 400) message = 'That message was rejected. Try rephrasing.';
      setError(message);
    } finally {
      setIsPending(false);
    }
  }

  function handleSuggestion(s: string) {
    setInput(s);
  }

  return (
    <div className="flex h-[calc(100dvh-280px)] min-h-[400px] flex-col">
      {/* Message list */}
      <Card className="flex flex-1 flex-col overflow-hidden p-0">
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-4"
        >
          {messages.length === 0 && !isPending && (
            <div className="py-8 text-center">
              <p className="mb-4 text-sm text-text-muted">Try asking:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSuggestion(s)}
                    className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs text-text-muted hover:text-text cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-md px-4 py-2 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-accent text-bg'
                      : 'bg-surface-2 text-text'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  {m.role === 'assistant' && m.model && (
                    <div className="mt-1.5 text-[10px] font-mono text-text-muted">
                      via {m.model}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isPending && (
              <div className="flex justify-start">
                <div className="rounded-md bg-surface-2 px-4 py-2 text-sm text-text-muted">
                  Thinking…
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Input bar */}
        <form
          onSubmit={handleSend}
          className="flex gap-2 border-t border-line p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about invoices, payments, balances…"
            disabled={isPending}
            className="min-h-11 flex-1 rounded-sm border border-line bg-bg px-3 py-2 text-sm text-text
                       placeholder:text-text-muted
                       focus:border-accent focus:outline-none
                       disabled:opacity-50"
          />
          <Button type="submit" loading={isPending} disabled={!input.trim()}>
            Send
          </Button>
        </form>
      </Card>

      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
