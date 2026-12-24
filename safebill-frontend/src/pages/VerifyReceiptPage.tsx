import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { receiptsApi, type Receipt } from '../api/receipts';
import { ReceiptCard } from '../components/invoices/ReceiptCard';
import {
  ReceiptVerificationPanel,
  type ReceiptVerificationStatus,
} from '../components/receipts/ReceiptVerificationPanel';
import { Spinner } from '../components/ui/Spinner';

export function VerifyReceiptPage() {
  const { receiptNumber } = useParams<{ receiptNumber: string }>();

  const { data: receipt, isLoading, isError } = useQuery({
    queryKey: ['verify-receipt', receiptNumber],
    queryFn: () => receiptsApi.getPublic(receiptNumber!),
    enabled: !!receiptNumber,
    retry: false,
  });

  return (
    <div className="min-h-screen bg-bg text-text">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex items-center justify-between">
          <Link to="/" className="text-base font-medium tracking-tight">
            SafeBill
          </Link>
          <span className="text-xs text-text-muted">Receipt verification</span>
        </header>

        {isLoading && (
          <div className="rounded-lg border-2 border-line bg-surface p-8 text-center">
            <Spinner />
            <p className="mt-2 text-sm text-text-muted">Looking up receipt…</p>
          </div>
        )}

        {(isError || (!isLoading && !receipt)) && (
          <div className="rounded-lg border-2 border-danger/40 bg-surface p-8">
            <h1 className="text-lg font-medium">Receipt not found</h1>
            <p className="mt-2 text-sm text-text-muted">
              No receipt with number{' '}
              <span className="font-mono">{receiptNumber}</span> exists on record.
              The receipt may have been deleted by its issuer, or the link is
              incorrect.
            </p>
            <p className="mt-4 text-xs text-text-muted">
              If you were handed a printed receipt, ask the issuer to confirm the
              receipt number.
            </p>
          </div>
        )}

        {receipt && (
          <>
            <VerifiedReceipt receipt={receipt} />

            <p className="mt-6 text-center text-xs text-text-muted">
              <Link to="/" className="underline hover:text-text">
                What is SafeBill?
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function VerifiedReceipt({ receipt }: { receipt: Receipt }) {
  const [status, setStatus] =
    useState<ReceiptVerificationStatus>('checking');

  return (
    <>
      <div className="mb-4">
        <ReceiptVerificationPanel
          receipt={receipt}
          onStatusChange={setStatus}
        />
      </div>

      {status === 'mismatch' ? (
        <div
          role="alert"
          className="rounded-md border border-danger/50 bg-surface p-6"
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-danger">
            Receipt withheld
          </p>
          <p className="mt-2 text-base font-medium">
            These receipt details could not be verified.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            The core fields no longer match the fingerprint stored with this
            receipt, so the document is hidden. Ask the issuer to reissue it and
            share the new verification link.
          </p>
        </div>
      ) : status !== 'checking' ? (
        <ReceiptCard receipt={receipt} hideQr />
      ) : null}
    </>
  );
}
