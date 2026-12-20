import { useState } from 'react';
import { Redaction } from '../ui/Redaction';

type View = 'public' | 'private';

export function InvoiceViewToggle() {
  const [view, setView] = useState<View>('public');
  const isPublic = view === 'public';

  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-[1fr_1fr]">
      <div>
        <h2 className="text-2xl font-medium tracking-tight">
          {isPublic ? 'What the chain shows' : 'What you see'}
        </h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-text-muted">
          {isPublic
            ? 'A block explorer shows a payment into a Hinkal vault. It cannot read who paid, how much, or what for. Your client list stays yours.'
            : 'You see the client, the amount, the memo, and the payment date. Everything you need to run a business, and nothing your competitors need.'}
        </p>

        <div
          role="group"
          aria-label="Invoice view"
          className="mt-8 inline-flex rounded-sm bg-surface p-1"
        >
          <button
            onClick={() => setView('public')}
            aria-pressed={isPublic}
            className={`rounded-sm px-4 py-3 text-sm transition-colors duration-150 cursor-pointer ${
              isPublic ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'
            }`}
          >
            Public view
          </button>
          <button
            onClick={() => setView('private')}
            aria-pressed={!isPublic}
            className={`rounded-sm px-4 py-3 text-sm transition-colors duration-150 cursor-pointer ${
              !isPublic ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'
            }`}
          >
            Your view
          </button>
        </div>
      </div>

      <div className="rounded-md bg-surface p-6">
        <div className="mb-6 flex items-center justify-between text-xs">
          <span className="font-mono text-text-muted">Invoice #04</span>
          <span className="text-text-muted">
            {isPublic ? 'Public view' : 'Your view'}
          </span>
        </div>

        <dl className="flex flex-col gap-4 font-mono text-sm">
          <Field label="Client"    isPublic={isPublic} value="Acme Studio" />
          <Field label="Amount"    isPublic={isPublic} value="500.00 USDC" />
          <Field label="Memo"      isPublic={isPublic} value="Logo design — Q1" />
          <Field label="Paid"      isPublic={isPublic} value="2026-12-17" />
          <div className="flex items-baseline justify-between">
            <dt className="text-text-muted">Vault</dt>
            <dd className="tabular text-text-muted">0x1a2b…c4d5</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function Field({
  label, value, isPublic,
}: { label: string; value: string; isPublic: boolean }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-text-muted">{label}</dt>
      <dd>
        {isPublic
          ? <Redaction width="6rem" />
          : <span className="tabular">{value}</span>}
      </dd>
    </div>
  );
}