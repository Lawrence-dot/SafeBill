import { useState } from 'react';
import { Redaction } from '../ui/Redaction';

type Viewer = 'with-key' | 'no-key';

export function ReceiptDemo() {
  const [viewer, setViewer] = useState<Viewer>('with-key');
  const hasKey = viewer === 'with-key';

  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-[1fr_1fr]">
      <div>
        <h2 className="text-2xl font-medium tracking-tight">
          Proof of income, scoped to one invoice
        </h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-text-muted">
          When an accountant or lender asks for evidence, SafeBill generates a read-only
          viewing key scoped to the invoices you choose. They verify those payments. They do
          not see the rest.
        </p>

        <div
          role="group"
          aria-label="Receipt viewer"
          className="mt-8 inline-flex rounded-sm bg-surface p-1"
        >
          <button
            onClick={() => setViewer('with-key')}
            aria-pressed={hasKey}
            className={`rounded-sm px-4 py-3 text-sm transition-colors duration-150 cursor-pointer ${
              hasKey ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'
            }`}
          >
            With viewing key
          </button>
          <button
            onClick={() => setViewer('no-key')}
            aria-pressed={!hasKey}
            className={`rounded-sm px-4 py-3 text-sm transition-colors duration-150 cursor-pointer ${
              !hasKey ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'
            }`}
          >
            Without the key
          </button>
        </div>
      </div>

      <div className="rounded-md bg-surface p-6">
        <div className="mb-6 flex items-center justify-between text-xs">
          <span className="font-mono text-text-muted">Receipt</span>
          <span className="text-text-muted">
            {hasKey ? 'Read-only access' : 'No key'}
          </span>
        </div>

        <dl className="flex flex-col gap-4 font-mono text-sm">
          <div className="flex items-baseline justify-between">
            <dt className="text-text-muted">Total</dt>
            <dd>
              {hasKey
                ? <span className="tabular">2,400.00 USDC</span>
                : <Redaction width="6rem" />}
            </dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-text-muted">Invoices</dt>
            <dd>
              {hasKey
                ? <span className="tabular">6</span>
                : <Redaction width="2rem" />}
            </dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-text-muted">Period</dt>
            <dd>
              {hasKey
                ? <span className="tabular">Oct – Dec 2026</span>
                : <Redaction width="6rem" />}
            </dd>
          </div>
        </dl>

        <p className="mt-6 text-xs leading-relaxed text-text-muted">
          {hasKey
            ? 'The viewing key verifies each payment on chain. It cannot move funds or read other invoices.'
            : 'Without the key, the receipt shows nothing. You choose what to share, invoice by invoice.'}
        </p>
      </div>
    </div>
  );
}