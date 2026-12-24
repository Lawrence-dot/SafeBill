import { useState } from 'react';
import { ChatPanel } from '../components/assistant/ChatPanel';
import { InvoiceDraftPanel } from '../components/assistant/InvoiceDraftPanel';

type Mode = 'chat' | 'invoice';

export function AssistantPage() {
  const [mode, setMode] = useState<Mode>('chat');

  return (
    <div className="max-w-3xl">
      <header className="mb-4">
        <p className="app-kicker">Workspace / assistant</p>
        <h1 className="text-2xl font-medium tracking-tight">Assistant</h1>
        <p className="app-page-subtitle">
          Ask about your finances or describe an invoice in plain English.
        </p>
      </header>

      <div
        role="group"
        aria-label="Assistant mode"
        className="mb-6 inline-flex rounded-full border border-line bg-surface p-1"
      >
        <button
          type="button"
          onClick={() => setMode('chat')}
          aria-pressed={mode === 'chat'}
          className={`min-h-11 rounded-full px-4 py-2 text-sm transition-colors duration-150 cursor-pointer ${
            mode === 'chat'
              ? 'bg-accent text-bg'
              : 'text-text-muted hover:text-text'
          }`}
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => setMode('invoice')}
          aria-pressed={mode === 'invoice'}
          className={`min-h-11 rounded-full px-4 py-2 text-sm transition-colors duration-150 cursor-pointer ${
            mode === 'invoice'
              ? 'bg-accent text-bg'
              : 'text-text-muted hover:text-text'
          }`}
        >
          Create invoice
        </button>
      </div>

      {mode === 'chat' ? <ChatPanel /> : <InvoiceDraftPanel />}
    </div>
  );
}
