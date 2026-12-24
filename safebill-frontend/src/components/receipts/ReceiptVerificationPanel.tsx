import { useEffect, useState } from 'react';
import type { Receipt } from '../../api/receipts';
import {
  verifyReceiptIntegrity,
  type ReceiptIntegrityStatus,
  type ReceiptIntegrityResult,
} from '../../lib/receiptIntegrity';
import './ReceiptVerificationPanel.css';

export type ReceiptVerificationStatus =
  | 'checking'
  | ReceiptIntegrityStatus
  | 'error';

type CheckState =
  | { phase: 'checking' }
  | { phase: 'done'; result: ReceiptIntegrityResult }
  | { phase: 'error' };

interface Props {
  receipt: Receipt;
  onStatusChange?: (status: ReceiptVerificationStatus) => void;
}

const COPY = {
  verified: {
    eyebrow: 'Core receipt details',
    title: 'Fingerprint matches',
    body: 'The receipt details match the SHA-256 fingerprint stored with this receipt. We recomputed it in your browser from the stored values.',
  },
  mismatch: {
    eyebrow: 'Core receipt details',
    title: 'Fingerprint does not match',
    body: 'One or more core details differ from the receipt that was fingerprinted. Do not rely on these figures. Ask the issuer to reissue the receipt.',
  },
  missing: {
    eyebrow: 'Core receipt details',
    title: 'No fingerprint recorded',
    body: 'This receipt has no stored fingerprint, so there is nothing to compare. Ask the issuer for a reissued receipt.',
  },
} as const;

export function ReceiptVerificationPanel({
  receipt,
  onStatusChange,
}: Props) {
  const [state, setState] = useState<CheckState>({ phase: 'checking' });

  useEffect(() => {
    let active = true;

    verifyReceiptIntegrity(receipt)
      .then((result) => {
        if (!active) return;

        setState({ phase: 'done', result });
        onStatusChange?.(result.status);
      })
      .catch(() => {
        if (!active) return;

        setState({ phase: 'error' });
        onStatusChange?.('error');
      });

    return () => {
      active = false;
    };
  }, [receipt, onStatusChange]);

  if (state.phase === 'checking') {
    return (
      <section
        className="receipt-check"
        data-status="checking"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="receipt-check__top">
          <StatusIcon status="checking" />
          <div>
            <p className="receipt-check__eyebrow">Receipt fingerprint</p>
            <h2 className="receipt-check__title">Checking core details…</h2>
            <p className="receipt-check__copy">
              Recomputing the SHA-256 fingerprint in your browser.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (state.phase === 'error') {
    return (
      <section
        className="receipt-check"
        data-status="error"
        aria-live="polite"
      >
        <div className="receipt-check__top">
          <StatusIcon status="error" />
          <div>
            <p className="receipt-check__eyebrow">Receipt fingerprint</p>
            <h2 className="receipt-check__title">
              Fingerprint check couldn&rsquo;t run
            </h2>
            <p className="receipt-check__copy">
              Your browser could not compute the SHA-256 fingerprint. Open this
              page over a secure connection in an up-to-date browser, then try
              again.
            </p>
            <button
              type="button"
              className="receipt-check__retry"
              onClick={() => window.location.reload()}
            >
              Reload and check again
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { result } = state;
  const copy = COPY[result.status];
  const checkedOn = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(result.checkedAt);

  return (
    <section
      className="receipt-check"
      data-status={result.status}
      aria-live="polite"
    >
      <div className="receipt-check__top">
        <StatusIcon status={result.status} />
        <div className="receipt-check__content">
          <p className="receipt-check__eyebrow">{copy.eyebrow}</p>
          <h2 className="receipt-check__title">{copy.title}</h2>
          <p className="receipt-check__copy">{copy.body}</p>
          <p className="receipt-check__meta">
            SHA-256 computed locally ·{' '}
            <time
              dateTime={result.checkedAt.toISOString()}
              title={checkedOn}
            >
              {checkedOn}
            </time>
          </p>

          <details className="receipt-check__details">
            <summary>See what was checked</summary>

            <div className="receipt-check__detail-grid">
              <div>
                <h3>Included in the fingerprint</h3>
                <p>
                  Receipt number and type, internal invoice and payment IDs,
                  issuer and client names, amount, relay fee, net amount,
                  invoice total, currency, payment date, payment address,
                  transaction reference(s), and receipt border colour.
                </p>
              </div>
              <div>
                <h3>Not included</h3>
                <p>
                  Note text, memo, logo image, and the created or updated
                  timestamps.
                </p>
              </div>
            </div>

            <dl className="receipt-check__digests">
              <div>
                <dt>Fingerprint on record</dt>
                <dd>{result.recordedHash ?? '—'}</dd>
              </div>
              <div>
                <dt>Fingerprint computed here</dt>
                <dd>{result.computedHash ?? '—'}</dd>
              </div>
            </dl>

            <p className="receipt-check__fine-print">
              This check confirms that the core fields shown here agree with the
              fingerprint returned with the receipt. It is not a wallet
              signature or an on-chain attestation, and it does not change the
              stored receipt.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}

function StatusIcon({
  status,
}: {
  status: 'checking' | 'verified' | 'mismatch' | 'missing' | 'error';
}) {
  if (status === 'checking') {
    return (
      <span
        className="receipt-check__icon receipt-check__icon--spinner"
        aria-hidden="true"
      />
    );
  }

  if (status === 'verified') {
    return (
      <span className="receipt-check__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3 19 5.8v5.3c0 4.1-2.7 7.3-7 9.6-4.3-2.3-7-5.5-7-9.6V5.8L12 3Z" />
          <path d="m8.5 12 2.3 2.3 4.7-4.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }

  if (status === 'mismatch' || status === 'error') {
    return (
      <span className="receipt-check__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 4 21 20H3L12 4Z" strokeLinejoin="round" />
          <path d="M12 10v4.5M12 17.5v.2" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  return (
    <span className="receipt-check__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 10.5v6M12 7.2v.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
