import { useState } from 'react';
import { LockIcon } from './LandingIcons';

type View = 'public' | 'private';

export function InvoiceViewToggle() {
  const [view, setView] = useState<View>('public');
  const isPublic = view === 'public';

  return (
    <div className="ledger">
      <div className="ledger__copy" data-reveal>
        <p className="ledger__eyebrow">
          {isPublic ? 'The public ledger' : 'Inside SafeBill'}
        </p>

        <h3 className="ledger__title">
          {isPublic
            ? 'A wallet history is a client list.'
            : 'Your books stay yours.'}
        </h3>

        <p className="ledger__desc">
          {isPublic
            ? 'On a public chain, anyone can look up a wallet and piece together who paid it, how often, and how much. Your pricing stops being private.'
            : 'Each invoice gets its own Hinkal receive address. The payment lands in a shielded balance. The public ledger sees a transfer, not the story behind it.'}
        </p>

        <div
          className="landing-toggle"
          role="group"
          aria-label="Invoice privacy view"
        >
          <button
            type="button"
            onClick={() => setView('public')}
            aria-pressed={isPublic}
            className={isPublic ? 'is-active' : ''}
          >
            Public ledger
          </button>
          <button
            type="button"
            onClick={() => setView('private')}
            aria-pressed={!isPublic}
            className={!isPublic ? 'is-active' : ''}
          >
            Your view
          </button>
        </div>

        <ul className="ledger__points">
          <li>
            <span className="ledger__dot" aria-hidden="true" />
            {isPublic
              ? 'Client, amount, and memo can be inferred from public activity.'
              : 'Client, amount, memo, and payment date stay in your SafeBill workspace.'}
          </li>
          <li>
            <span className="ledger__dot" aria-hidden="true" />
            {isPublic
              ? 'One address can reveal every customer you have ever had.'
              : 'A fresh shielded address is created for every invoice.'}
          </li>
        </ul>
      </div>

      {/* Keep the reveal target stable: switching views rewrites the ticket's
          class list, which must not remove the class added by the observer. */}
      <div className="ledger__ticket-wrap landing-delay-1" data-reveal>
        <div
          className={`ledger__ticket ${isPublic ? 'is-public' : ''}`}
          aria-live="polite"
        >
        <div className="ledger__ticket-top">
          <span className="ledger__ticket-number">Invoice #04</span>
          <span className="ledger__status">
            <span className="ledger__status-dot" aria-hidden="true" />
            {isPublic ? 'Public ledger' : 'Your workspace'}
          </span>
        </div>

        <div className="ledger__amount">
          <span>Invoice total</span>
          <strong>
            {isPublic ? (
              <span className="ledger__mask ledger__mask--amount" aria-hidden="true" />
            ) : (
              '500.00'
            )}{' '}
            <small>USDC</small>
          </strong>
          {isPublic && <span className="sr-only">Hidden on the public ledger</span>}
        </div>

        <dl className="ledger__rows">
          <LedgerRow label="Client" value="Acme Studio" masked={isPublic} width="8.5rem" />
          <LedgerRow label="For" value="Brand identity — Q4" masked={isPublic} width="10rem" />
          <LedgerRow label="Paid" value="17 Dec 2026" masked={isPublic} width="6.5rem" />
          <div className="ledger__row">
            <dt>Vault</dt>
            <dd className="ledger__mono">0x1a2b…c4d5</dd>
          </div>
        </dl>

        <div className="ledger__ticket-footer">
          <LockIcon className="ledger__footer-icon" />
          <span>
            {isPublic
              ? 'A transfer to a shielded vault. No client list attached.'
              : 'This is the record only you can unfold.'}
          </span>
        </div>
        </div>
      </div>
    </div>
  );
}

function LedgerRow({
  label,
  value,
  masked,
  width,
}: {
  label: string;
  value: string;
  masked: boolean;
  width: string;
}) {
  return (
    <div className="ledger__row">
      <dt>{label}</dt>
      <dd>
        {masked ? (
          <span
            className="ledger__mask"
            style={{ width }}
            aria-hidden="true"
          />
        ) : (
          <span>{value}</span>
        )}
      </dd>
    </div>
  );
}
