import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  receiptsApi,
  downloadReceiptPdf,
  printReceiptPdf,
} from '../api/receipts';
import { ReceiptCard } from '../components/invoices/ReceiptCard';
import { ReceiptVerificationPanel } from '../components/receipts/ReceiptVerificationPanel';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { EmailPromptModal } from '../components/ui/EmailPromptModal';

export function ReceiptDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: receipt, isLoading, isError } = useQuery({
    queryKey: ['receipt-detail', id],
    queryFn: () => receiptsApi.get(id!),
    enabled: !!id,
  });

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  async function handlePrint() {
    if (!receipt) return;

    setPrinting(true);
    setPrintError(null);

    try {
      await printReceiptPdf(receipt.id);
    } catch (error) {
      console.error('[ReceiptDetailPage] print', error);
      setPrintError(
        'Could not prepare the print view. Download the PDF and print it from your PDF viewer instead.',
      );
    } finally {
      setPrinting(false);
    }
  }

  async function handleEmailSubmit(toEmail: string) {
    if (!receipt) return;
    setEmailSubmitting(true);
    setEmailError(null);
    try {
      await receiptsApi.email(receipt.id, toEmail);
      setEmailSuccess(`Receipt emailed to ${toEmail}`);
      setEmailModalOpen(false);
      setTimeout(() => setEmailSuccess(null), 5000);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) setEmailError('Your session expired. Sign in again.');
      else if (status === 404) setEmailError('Receipt not found.');
      else if (status === 400) setEmailError('That email address was rejected.');
      else if (status === 502 || status === 503) setEmailError('Email service is temporarily down.');
      else setEmailError(err instanceof Error ? err.message : 'Could not send email.');
    } finally {
      setEmailSubmitting(false);
    }
  }

  if (isLoading) return <Spinner />;

  if (isError || !receipt) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-medium tracking-tight">Receipt not found</h1>
        <p className="mt-2 text-sm text-text-muted">
          This receipt may belong to a different account or the link is incorrect.
        </p>
        <Link to="/app/receipts" className="mt-4 inline-block text-sm text-text underline">
          Back to receipts
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-4">
        <p className="app-kicker">Document / receipt</p>
        <Link
          to="/app/receipts"
          className="mt-2 inline-block text-sm text-text-muted hover:text-text"
        >
          ← All receipts
        </Link>
      </div>

      <ReceiptCard receipt={receipt} />

      <div className="no-print mt-4">
        <ReceiptVerificationPanel receipt={receipt} />
      </div>

      <div className="no-print mt-6 flex flex-wrap gap-2">
        <Button variant="ghost" loading={printing} onClick={handlePrint}>
          Print
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            downloadReceiptPdf(receipt.id, `receipt-${receipt.receiptNumber}.pdf`)
          }
        >
          Download PDF
        </Button>
        <Button variant="ghost" onClick={() => setEmailModalOpen(true)}>
          Email receipt
        </Button>
        <Link to={`/app/invoices/${receipt.invoiceId}`}>
          <Button variant="ghost">View invoice</Button>
        </Link>
      </div>

      {emailSuccess && (
        <div className="mt-4 rounded-sm border border-success bg-success/10 px-3 py-2 text-sm text-success">
          {emailSuccess}
        </div>
      )}

      {printError && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {printError}
        </p>
      )}

      <EmailPromptModal
        open={emailModalOpen}
        onClose={() => {
          setEmailModalOpen(false);
          setEmailError(null);
        }}
        title="Email receipt"
        description="Send a PDF copy of this receipt to your client."
        onSubmit={handleEmailSubmit}
        submitting={emailSubmitting}
        error={emailError}
      />
    </div>
  );
}
