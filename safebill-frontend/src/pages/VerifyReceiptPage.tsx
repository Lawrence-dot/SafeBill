import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { receiptsApi } from '../api/receipts';
import { ReceiptCard } from '../components/invoices/ReceiptCard';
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
            <div className="mb-6 rounded-md border border-success bg-success/10 p-4">
              <p className="text-sm font-medium text-success">
                ✓ Verified authentic receipt
              </p>
              <p className="mt-1 text-xs text-text-muted">
                This receipt was served directly from SafeBill&rsquo;s records. The
                amount, date, and transaction below match what was stored when the
                receipt was generated.
              </p>
            </div>

            <ReceiptCard receipt={receipt} hideQr />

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