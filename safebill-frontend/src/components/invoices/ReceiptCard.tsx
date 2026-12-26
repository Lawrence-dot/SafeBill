
import { QRCodeSVG } from 'qrcode.react';
import type { Receipt } from '../../api/receipts';
import { explorerTxUrl } from '../../api/paymenturi';
import { ReceiptFooterArt } from '../receipts/ReceiptFooterArt';

const fmt = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

interface Props {
  receipt: Receipt;
  hideQr?: boolean;
}

export function ReceiptCard({ receipt, hideQr = false }: Props) {
  const paidOn = new Date(receipt.paidAt).toLocaleString();
  const verifyUrl = `${window.location.origin}/verify/${receipt.receiptNumber}`;
  const borderColor = receipt.borderColor ?? '#F58549';

  const isSettlement = receipt.kind === 'settlement';
  const isPartial = !isSettlement && receipt.amount < receipt.invoiceAmount;

  const pct =
    receipt.invoiceAmount > 0
      ? Math.min(
          100,
          Math.round((receipt.amount / receipt.invoiceAmount) * 100)
        )
      : 100;

  const hasPaymentBreakdown =
    !isSettlement &&
    receipt.relayFee != null &&
    receipt.netAmount != null;
  const showPaymentBreakdown =
    receipt.showPaymentBreakdown !== false && hasPaymentBreakdown;
  const showTransactionRefs = receipt.showTransactionRefs !== false;
  const showQr = !hideQr && receipt.showQr !== false;
  const showMemo = receipt.showMemo !== false;

  return (
    <div
      className="print-receipt rounded-lg border-2 bg-surface p-1"
      style={{ borderColor }}
    >
      <div className="rounded border p-6 sm:p-8" style={{ borderColor }}>
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
              SafeBill
            </p>
            <p className="mt-1 text-2xl font-medium tracking-tight">
              {isSettlement
                ? 'Settlement Receipt'
                : isPartial
                  ? 'Partial Payment Receipt'
                  : 'Payment Receipt'}
            </p>
          </div>

          <div className="flex items-start gap-4">
            {receipt.logoDataUrl && (
              <img
                src={receipt.logoDataUrl}
                alt="Issuer logo"
                className="h-12 w-12 rounded-sm object-contain"
              />
            )}

            <div className="text-right">
              <p className="text-xs text-text-muted">Receipt no.</p>
              <p className="mt-1 font-mono text-sm tabular">
                {receipt.receiptNumber}
              </p>
            </div>
          </div>
        </div>

        {/* Partial payment banner */}
        {isPartial && (
          <div
            role="status"
            className="mb-6 rounded-sm border border-accent bg-accent/10 px-4 py-3 text-center text-xs font-bold uppercase tracking-widest text-accent"
          >
            Partial payment · Invoice not yet fully paid
          </div>
        )}

        {/* Amount + status */}
        <div className="mb-6 flex flex-col gap-6 border-y border-line py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {isSettlement && (
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-success">
                Paid in full
              </p>
            )}

            <p className="text-xs text-text-muted">
              {isSettlement ? 'Amount paid' : 'Gross amount paid'}
            </p>

            <p className="mt-1 font-mono text-4xl tabular">
              {fmt(receipt.amount)}{' '}
              <span className="text-xl text-text-muted">
                {receipt.currency}
              </span>
            </p>

            {/* Relay fee breakdown */}
            {showPaymentBreakdown && (
              <div className="mt-5 max-w-sm rounded-sm bg-bg p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Payment breakdown
                </p>

                <div className="flex items-center justify-between gap-4 text-sm">
                  <span className="text-text-muted">Gross payment</span>
                  <span className="font-mono tabular">
                    {fmt(receipt.amount)} {receipt.currency}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-4 text-sm">
                  <span className="text-text-muted">Hinkal relay fee</span>
                  <span className="font-mono tabular">
                    −{fmt(receipt.relayFee!)} {receipt.currency}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-4 border-t border-line pt-3 text-sm font-semibold">
                  <span>Net amount received</span>
                  <span className="font-mono tabular text-success">
                    {fmt(receipt.netAmount!)} {receipt.currency}
                  </span>
                </div>
              </div>
            )}

            {isPartial && (
              <>
                <div className="mt-3 max-w-xs">
                  <p className="text-xs text-text-muted">
                    of {fmt(receipt.invoiceAmount)} {receipt.currency} invoice
                    total ({pct}%)
                  </p>

                  <div
                    role="progressbar"
                    aria-label="Share of the invoice covered by this payment"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-bg"
                  >
                    <div
                      className="h-full rounded-sm bg-accent"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <span className="-rotate-3 inline-flex items-center gap-1.5 rounded-full border-2 border-accent px-3 py-1 text-xs font-bold uppercase tracking-widest text-accent">
                    Partial payment
                  </span>
                </div>
              </>
            )}

            {!isSettlement && !isPartial && (
              <div className="mt-4">
                <span className="-rotate-3 inline-flex items-center gap-1.5 rounded-full border-2 border-success px-3 py-1 text-xs font-bold uppercase tracking-widest text-success">
                  ✓ Paid
                </span>
              </div>
            )}

            {isSettlement && (
              <div className="mt-4">
                <span className="-rotate-3 inline-flex items-center gap-1.5 rounded-full border-2 border-success px-3 py-1 text-xs font-bold uppercase tracking-widest text-success">
                  ✓ Paid in full
                </span>
              </div>
            )}
          </div>

          {showQr && (
            <div className="flex flex-col items-center self-start sm:self-center">
              <div className="rounded-md bg-white p-2">
                <QRCodeSVG value={verifyUrl} size={104} level="M" />
              </div>
              <p className="mt-2 text-center text-[10px] leading-tight text-text-muted">
                Scan to verify
              </p>
            </div>
          )}
        </div>

        {/* Details */}
        <dl className="mb-6 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
          <Field label="Issued by" value={receipt.issuerName} />
          <Field label="Paid on" value={paidOn} mono />
          <Field label="Paid by" value={receipt.clientName} />
          <Field
            label="Destination"
            value={receipt.vaultAddress}
            mono
            small
            breakAll
          />

          {isPartial && (
            <Field
              label="Invoice total"
              value={`${fmt(receipt.invoiceAmount)} ${receipt.currency}`}
              mono
            />
          )}

          {showMemo && receipt.memo && (
            <Field label="For" value={receipt.memo} />
          )}
        </dl>

        {/* Transactions */}
        {showTransactionRefs && receipt.kind === 'payment' && receipt.txHash && (
          <div className="mb-6 rounded-sm bg-bg p-4">
            <p className="mb-1 text-xs text-text-muted">Transaction</p>
            <a
              href={explorerTxUrl(receipt.txHash)}
              target="_blank"
              rel="noreferrer"
              className="break-all font-mono text-xs text-text underline hover:text-accent"
            >
              {receipt.txHash} ↗
            </a>
          </div>
        )}

        {showTransactionRefs &&
          receipt.kind === 'settlement' &&
          receipt.paymentTxHashes && (
          <div className="mb-6 rounded-sm bg-bg p-4">
            <p className="mb-2 text-xs text-text-muted">
              Payments included in this settlement
            </p>
            <ul className="flex flex-col gap-1">
              {parseTxHashes(receipt.paymentTxHashes).map((h) => (
                <li key={h}>
                  <a
                    href={explorerTxUrl(h)}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all font-mono text-xs text-text underline hover:text-accent"
                  >
                    {h} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {receipt.notes && (
          <div className="mb-6">
            <p className="mb-1 text-xs text-text-muted">Notes</p>
            <p className="text-sm leading-relaxed">{receipt.notes}</p>
          </div>
        )}

        <div className="border-t border-line pt-4">
          <ReceiptFooterArt
            design={receipt.footerDesign}
            color={borderColor}
          />

          {receipt.footerMessage && (
            <p className="mt-3 text-sm leading-relaxed">
              {receipt.footerMessage}
            </p>
          )}

          <p className="text-xs leading-relaxed text-text-muted">
            {isSettlement
              ? `This settlement receipt confirms that invoice #${receipt.invoiceId.slice(0, 8)} was paid in full — ${fmt(receipt.amount)} ${receipt.currency} received across ${parseTxHashes(receipt.paymentTxHashes ?? '[]').length} payment(s). Payment was received privately via Hinkal. Verify against SafeBill's records.`
              : isPartial
                ? `This receipt confirms a gross payment of ${fmt(receipt.amount)} ${receipt.currency} toward invoice #${receipt.invoiceId.slice(0, 8)} (total ${fmt(receipt.invoiceAmount)} ${receipt.currency}). The invoice is not yet fully paid.`
                : `This receipt confirms a gross payment of ${fmt(receipt.amount)} ${receipt.currency} toward invoice #${receipt.invoiceId.slice(0, 8)}. Payment was received privately via Hinkal. Verify against SafeBill's records.`}
          </p>
        </div>
      </div>
    </div>
  );
}

function parseTxHashes(json: string): string[] {
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr)
      ? arr.filter((x) => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function Field({
  label,
  value,
  mono,
  small,
  breakAll,
}: {
  label: string;
  value: string;
  mono?: boolean;
  small?: boolean;
  breakAll?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd
        className={`mt-1 ${mono ? 'font-mono tabular' : 'font-medium'} ${
          small ? 'text-xs' : 'text-sm'
        } ${breakAll ? 'break-all' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
