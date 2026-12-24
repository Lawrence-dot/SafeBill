
import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  invoicesApi,
  downloadInvoicePdf,
  type Invoice,
  type PaymentSummary,
} from '../api/invoices';
import { receiptsApi, type Receipt } from '../api/receipts';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { StatusBadge } from '../components/ui/Badge';
import { Redaction } from '../components/ui/Redaction';
import { EmailPromptModal } from '../components/ui/EmailPromptModal';
import { ReceiptCard } from '../components/invoices/ReceiptCard';
import { useProfile } from '../hooks/useProfile';
import { GenerateReceiptForm } from '../components/invoices/GenerateReceiptForm';
import {
  buildPaymentUri,
  explorerAddressUrl,
  explorerTxUrl,
} from '../api/paymenturi';

type View = 'private' | 'public';

const formatAmount = (amount?: number | null) => {
  return (amount ?? 0).toLocaleString();
};

function getNetworkName(chainId: number): string {
  switch (chainId) {
    case 5042002:
      return 'Arc Testnet';
    case 56:
      return 'BNB Chain';
    default:
      return `Chain ${chainId}`;
  }
}

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();

  const [view, setView] = useState<View>('private');
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);

  const { data: invoice, isLoading, isError } = useQuery<Invoice>({
    queryKey: ['invoice', id],
    queryFn: () => invoicesApi.get(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      return s === 'pending' || s === 'partiallypaid' ? 5000 : false;
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: { clientRef?: string; memo?: string | null }) =>
      invoicesApi.update(id!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setEditing(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => invoicesApi.remove(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      navigate('/app/invoices');
    },
  });

  const generateReceiptMutation = useMutation({
    mutationFn: (payload: { paymentEventId: string; notes: string | null }) => {
      const issuer = profile?.businessName?.trim();

      if (!issuer) {
        throw new Error(
          'Set your business name in Settings before generating receipts.',
        );
      }

      return receiptsApi.generate({
        paymentEventId: payload.paymentEventId,
        issuerName: issuer,
        notes: payload.notes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      setGeneratingFor(null);
    },
  });

  if (isLoading) return <Spinner />;

  if (isError || !invoice) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-medium tracking-tight">
          Invoice not found
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          This invoice may have been deleted or belongs to a different account.
        </p>
        <Link
          to="/app/invoices"
          className="mt-4 inline-block text-sm text-text underline"
        >
          Back to invoices
        </Link>
      </div>
    );
  }

  const currentInvoice = invoice;

  const isPublic = view === 'public';
  const payments = currentInvoice.payments ?? [];
  const remaining = Math.max(
    currentInvoice.amount - currentInvoice.amountPaid,
    0,
  );
  const isFullyPaid = currentInvoice.status === 'paid';

  const networkName = getNetworkName(currentInvoice.chainId);

  const isSupportedCurrency =
    (currentInvoice.currency === 'USDC' &&
      currentInvoice.chainId === 5042002) ||
    (currentInvoice.currency === 'USDT' &&
      currentInvoice.chainId === 56);

  let paymentUri = '';

  if (isSupportedCurrency && !isFullyPaid) {
    try {
      paymentUri = buildPaymentUri(
        currentInvoice.linkId,
        currentInvoice.currency,
        remaining || currentInvoice.amount,
        currentInvoice.chainId,
      );
    } catch {
      paymentUri = '';
    }
  }

  const progressPct =
    currentInvoice.amount > 0
      ? Math.min(
          (currentInvoice.amountPaid / currentInvoice.amount) * 100,
          100,
        )
      : 0;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(currentInvoice.linkId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable.
    }
  }

  async function handleEmailSubmit(toEmail: string) {
    setEmailSubmitting(true);
    setEmailError(null);

    try {
      await invoicesApi.email(currentInvoice.id, toEmail);
      setEmailSuccess(`Invoice emailed to ${toEmail}`);
      setEmailModalOpen(false);
      setTimeout(() => setEmailSuccess(null), 5000);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;

      if (status === 401) {
        setEmailError('Your session expired. Sign in again.');
      } else if (status === 404) {
        setEmailError('Invoice not found.');
      } else if (status === 400) {
        setEmailError('That email address was rejected.');
      } else if (status === 502 || status === 503) {
        setEmailError('Email service is temporarily down.');
      } else {
        setEmailError(
          err instanceof Error ? err.message : 'Could not send email.',
        );
      }
    } finally {
      setEmailSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl">
      <div className="mb-4">
        <p className="app-kicker">Billing / invoice</p>
        <Link
          to="/app/invoices"
          className="mb-4 mt-2 inline-block text-sm text-text-muted hover:text-text"
        >
          ← All invoices
        </Link>

        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-medium tracking-tight">
              Invoice{' '}
              <span className="font-mono text-text-muted">
                #{currentInvoice.id.slice(0, 8)}
              </span>
            </h1>

            {currentInvoice.memo && (
              <p className="mt-1 text-base">{currentInvoice.memo}</p>
            )}

            <p className="mt-1 text-sm text-text-muted">
              Created {new Date(currentInvoice.createdAt).toLocaleString()}
            </p>
          </div>

          <StatusBadge status={currentInvoice.status} />
        </header>
      </div>

      <div
        role="group"
        aria-label="Invoice view"
        className="mb-6 inline-flex rounded-full border border-line bg-surface p-1"
      >
        <button
          onClick={() => setView('private')}
          aria-pressed={!isPublic}
          className={`cursor-pointer rounded-full px-4 py-2 text-sm transition-colors duration-150 ${
            !isPublic
              ? 'bg-accent text-bg'
              : 'text-text-muted hover:text-text'
          }`}
        >
          Your view
        </button>

        <button
          onClick={() => setView('public')}
          aria-pressed={isPublic}
          className={`cursor-pointer rounded-full px-4 py-2 text-sm transition-colors duration-150 ${
            isPublic
              ? 'bg-accent text-bg'
              : 'text-text-muted hover:text-text'
          }`}
        >
          Public view
        </button>
      </div>

      <p className="mb-8 max-w-2xl text-sm text-text-muted">
        {isPublic
          ? 'What a block explorer and your client see. Client name, amount and description are not on chain.'
          : 'What you see as the freelancer. Your client only ever sees the vault address.'}
      </p>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-4 text-sm font-medium">Details</h2>

            {editing ? (
              <EditForm
                invoice={currentInvoice}
                onSubmit={(payload) => updateMutation.mutate(payload)}
                onCancel={() => setEditing(false)}
                submitting={updateMutation.isPending}
              />
            ) : (
              <dl className="flex flex-col gap-4">
                <Row label="Issued by" hidden={false}>
                  {profile?.businessName ? (
                    profile.businessName
                  ) : (
                    <Link
                      to="/app/settings"
                      className="text-xs text-text-muted underline hover:text-text"
                    >
                      Set your business name
                    </Link>
                  )}
                </Row>

                <Row label="Client" hidden={isPublic}>
                  {currentInvoice.clientRef}
                </Row>

                <Row label="Amount" hidden={isPublic}>
                  <span className="font-mono tabular">
                    {formatAmount(currentInvoice.amount)}{' '}
                    {currentInvoice.currency}
                  </span>
                </Row>

                <Row label="Network" hidden={false}>
                  {networkName}
                </Row>

                <Row label="Description" hidden={isPublic}>
                  {currentInvoice.memo ?? (
                    <span className="text-text-muted">—</span>
                  )}
                </Row>

                <Row label="Vault address" hidden={false}>
                  <span className="break-all font-mono text-xs">
                    {currentInvoice.linkId}
                  </span>
                </Row>

                {currentInvoice.paidAt && (
                  <Row label="Fully paid" hidden={isPublic}>
                    <span className="font-mono tabular">
                      {new Date(currentInvoice.paidAt).toLocaleString()}
                    </span>
                  </Row>
                )}
              </dl>
            )}

            {!editing && !isPublic && (
              <div className="mt-6 flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => setEditing(true)}>
                  Edit
                </Button>

                <Button
                  variant="ghost"
                  onClick={() =>
                    downloadInvoicePdf(
                      currentInvoice.id,
                      `invoice-${currentInvoice.id.slice(0, 8)}.pdf`,
                    )
                  }
                >
                  Download PDF
                </Button>

                <Button
                  variant="ghost"
                  onClick={() => setEmailModalOpen(true)}
                >
                  Email invoice
                </Button>

                {(currentInvoice.status === 'pending' ||
                  currentInvoice.status === 'partiallypaid') && (
                  <Button
                    variant="danger"
                    loading={deleteMutation.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Delete this invoice? This cannot be undone.',
                        )
                      ) {
                        deleteMutation.mutate();
                      }
                    }}
                  >
                    Delete
                  </Button>
                )}
              </div>
            )}

            {emailSuccess && (
              <div className="mt-4 rounded-sm border border-success bg-success/10 px-3 py-2 text-sm text-success">
                {emailSuccess}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-2 text-sm font-medium">Payment progress</h2>

            <div className="mb-4 flex items-baseline justify-between">
              <span className="font-mono text-lg tabular">
                {formatAmount(currentInvoice.amountPaid)}{' '}
                <span className="text-text-muted">
                  / {formatAmount(currentInvoice.amount)}{' '}
                  {currentInvoice.currency}
                </span>
              </span>

              <span className="font-mono text-xs tabular text-text-muted">
                {progressPct.toFixed(1)}%
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-sm bg-bg">
              <div
                className={`h-full rounded-sm ${
                  isFullyPaid ? 'bg-success' : 'bg-accent'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {!isFullyPaid && remaining > 0 && (
              <p className="mt-3 text-xs text-text-muted">
                {formatAmount(remaining)} {currentInvoice.currency} remaining
              </p>
            )}
          </Card>

          {!isFullyPaid && (
            <Card>
              <h2 className="mb-2 text-sm font-medium">Vault address</h2>

              <p className="mb-4 text-xs text-text-muted">
                This is the one-time receive address Hinkal created for this
                invoice on {networkName}. The client can send the full amount
                or partial payments — each lands in your private balance.
              </p>

              <div className="flex items-center gap-3">
                <code className="flex-1 break-all rounded-sm bg-bg px-3 py-2 font-mono text-xs text-text">
                  {currentInvoice.linkId}
                </code>

                <Button variant="ghost" onClick={copyAddress}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>

              <a
                href={explorerAddressUrl(
                  currentInvoice.linkId,
                  currentInvoice.chainId,
                )}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-block text-xs text-text-muted underline hover:text-text"
              >
                View on {networkName} explorer ↗
              </a>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {!isFullyPaid && (
            <Card>
              <h2 className="mb-4 text-sm font-medium">
                {remaining < currentInvoice.amount
                  ? 'Pay remaining'
                  : 'Client pays'}
              </h2>

              {isSupportedCurrency && paymentUri ? (
                <div className="flex flex-col items-center">
                  <div className="rounded-md bg-bnb-softLight p-4">
                    <QRCodeSVG value={paymentUri} size={220} />
                  </div>

                  <p className="mt-4 text-center text-xs text-text-muted">
                    Scan with a compatible wallet on {networkName}. Pre-filled
                    for{' '}
                    {formatAmount(remaining || currentInvoice.amount)}{' '}
                    {currentInvoice.currency} to the vault address.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-danger">
                  A payment QR code is unavailable for this invoice's
                  currency and network combination.
                </p>
              )}
            </Card>
          )}

          {isFullyPaid && payments.length > 1 && (
            <SettlementReceiptBlock
              invoiceId={currentInvoice.id}
              invoice={currentInvoice}
            />
          )}

          {payments.length > 0 && (
            <div className="flex flex-col gap-4">
              <h2 className="text-sm font-medium">
                Payments ({payments.length})
              </h2>

              {payments.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  invoice={currentInvoice}
                  generatingFor={generatingFor}
                  setGeneratingFor={setGeneratingFor}
                  generateMutation={generateReceiptMutation}
                />
              ))}
            </div>
          )}

          {payments.length === 0 && !isFullyPaid && (
            <Card>
              <p className="text-xs text-text-muted">
                This invoice is <strong className="text-text">pending</strong>.
                Status updates automatically when a payment to the vault
                address is detected on chain. Partial payments are supported —
                the invoice becomes <strong className="text-text">paid</strong>{' '}
                once the total matches the amount.
              </p>
            </Card>
          )}
        </div>
      </div>

      <EmailPromptModal
        open={emailModalOpen}
        onClose={() => {
          setEmailModalOpen(false);
          setEmailError(null);
        }}
        title="Email invoice"
        description="Send a PDF copy of this invoice to your client."
        onSubmit={handleEmailSubmit}
        submitting={emailSubmitting}
        error={emailError}
      />
    </div>
  );
}

function SettlementReceiptBlock({
  invoiceId,
  invoice,
}: {
  invoiceId: string;
  invoice: Invoice;
}) {
  const queryClient = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const { data: profile } = useProfile();
  const hasBusinessName = !!profile?.businessName?.trim();

  const { data: settlement, isLoading } = useQuery<Receipt | null>({
    queryKey: ['settlement-receipt', invoiceId],
    queryFn: async () => {
      try {
        return await receiptsApi.getSettlementByInvoice(invoiceId);
      } catch (e: unknown) {
        const status = (e as { response?: { status?: number } })?.response
          ?.status;

        if (status === 404) return null;
        throw e;
      }
    },
    retry: false,
  });

  const generateMutation = useMutation({
    mutationFn: (payload: { notes: string | null }) => {
      const issuer = profile?.businessName?.trim();

      if (!issuer) {
        throw new Error(
          'Set your business name in Settings before generating receipts.',
        );
      }

      return receiptsApi.generateSettlement(invoiceId, {
        issuerName: issuer,
        notes: payload.notes,
      });
    },
    onSuccess: (created) => {
      queryClient.setQueryData(['settlement-receipt', invoiceId], created);
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      setGenerating(false);
    },
  });

  if (isLoading) return null;

  if (settlement) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-sm font-medium">Full payment receipt</h2>
        <ReceiptCard receipt={settlement} />

        <div className="no-print flex flex-wrap gap-2">
          <Link
            to={`/app/receipts/${settlement.id}`}
            className="self-center text-xs text-text-muted hover:text-text"
          >
            View receipt →
          </Link>
        </div>
      </div>
    );
  }

  if (generating) {
    return (
      <Card>
        <h2 className="mb-4 text-sm font-medium">
          Generate Full Receipt
        </h2>

        <p className="mb-6 text-xs text-text-muted">
          This receipt covers the full invoice ({invoice.currency}{' '}
          {formatAmount(invoice.amount)}) and lists every payment made toward
          it.
        </p>

        <GenerateReceiptForm
          onSubmit={(payload) => generateMutation.mutate(payload)}
          onCancel={() => setGenerating(false)}
          submitting={generateMutation.isPending}
        />

        {generateMutation.isError && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {generateMutation.error instanceof Error
              ? generateMutation.error.message
              : 'Could not generate settlement receipt.'}
          </p>
        )}
      </Card>
    );
  }

  if (!hasBusinessName) {
    return (
      <Card>
        <h2 className="mb-2 text-sm font-medium">Full payment receipt</h2>
        <p className="mb-2 text-xs text-text-muted">
          Set your business name in Settings before generating receipts.
        </p>
        <Link
          to="/app/settings"
          className="text-xs text-text underline hover:text-accent"
        >
          Open Settings →
        </Link>
      </Card>
    );
  }

  return (
    <Card>
      <h2 className="mb-2 text-sm font-medium">Full payment receipt</h2>
      <p className="mb-4 text-xs text-text-muted">
        This invoice was paid through {(invoice.payments ?? []).length} payments.
        Generate one full receipt covering the entire invoice and all payments.
      </p>

      <Button onClick={() => setGenerating(true)}>
        Generate Full Receipt
      </Button>
    </Card>
  );
}

function PaymentRow({
  payment,
  invoice,
  generatingFor,
  setGeneratingFor,
  generateMutation,
}: {
  payment: PaymentSummary;
  invoice: Invoice;
  generatingFor: string | null;
  setGeneratingFor: (id: string | null) => void;
  generateMutation: ReturnType<
    typeof useMutation<
      Receipt,
      Error,
      { paymentEventId: string; notes: string | null }
    >
  >;
}) {
  const { data: receipt, isLoading } = useQuery<Receipt | null>({
    queryKey: ['receipt', payment.receiptId ?? 'none', payment.id],
    queryFn: async () => {
      if (!payment.receiptId) return null;
      return receiptsApi.get(payment.receiptId);
    },
    enabled: !!payment.receiptId,
  });

  const { data: profile } = useProfile();
  const hasBusinessName = !!profile?.businessName?.trim();
  const isGenerating = generatingFor === payment.id;

  const grossAmount = payment.amount + payment.relayFee;

  if (payment.receiptId && isLoading) {
    return (
      <Card>
        <p className="text-xs text-text-muted">Loading receipt…</p>
      </Card>
    );
  }

  if (payment.receiptId && receipt) {
    return (
      <div className="flex flex-col gap-3">
        <ReceiptCard receipt={receipt} />

        <div className="no-print flex flex-wrap gap-2">
          <Link
            to={`/app/receipts/${receipt.id}`}
            className="self-center text-xs text-text-muted hover:text-text"
          >
            View receipt →
          </Link>
        </div>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <Card>
        <h3 className="mb-4 text-sm font-medium">
          Receipt for {formatAmount(grossAmount)} {invoice.currency}
        </h3>

        <p className="mb-4 text-xs text-text-muted">
          Net received: {formatAmount(payment.amount)} {invoice.currency}
          {' · '}
          Relay fee: {formatAmount(payment.relayFee)} {invoice.currency}
        </p>

        <GenerateReceiptForm
          onSubmit={(payload) =>
            generateMutation.mutate({
              paymentEventId: payment.id,
              ...payload,
            })
          }
          onCancel={() => setGeneratingFor(null)}
          submitting={generateMutation.isPending}
        />

        {generateMutation.isError && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {generateMutation.error instanceof Error
              ? generateMutation.error.message
              : 'Could not generate receipt.'}
          </p>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs text-text-muted">Net received</p>
          <span className="font-mono tabular text-lg">
            {formatAmount(payment.amount)} {invoice.currency}
          </span>
        </div>

        <span className="text-right text-xs text-text-muted">
          {new Date(payment.detectedAt).toLocaleString()}
        </span>
      </div>

      <dl className="mb-4 flex flex-col gap-2 border-t border-border pt-3">
        <Row label="Relay fee" hidden={false}>
          <span className="font-mono tabular">
            {formatAmount(payment.relayFee)} {invoice.currency}
          </span>
        </Row>

        <Row label="Gross payment" hidden={false}>
          <span className="font-mono tabular font-medium">
            {formatAmount(grossAmount)} {invoice.currency}
          </span>
        </Row>
      </dl>

      <a
        href={explorerTxUrl(payment.txHash, invoice.chainId)}
        target="_blank"
        rel="noreferrer"
        className="mb-4 block break-all font-mono text-xs text-text-muted hover:text-accent"
      >
        {payment.txHash} ↗
      </a>

      {hasBusinessName ? (
        <Button onClick={() => setGeneratingFor(payment.id)}>
          Generate receipt
        </Button>
      ) : (
        <>
          <p className="mb-2 text-xs text-text-muted">
            Set your business name in Settings before generating receipts.
          </p>

          <Link
            to="/app/settings"
            className="text-xs text-text underline hover:text-accent"
          >
            Open Settings →
          </Link>
        </>
      )}
    </Card>
  );
}

function Row({
  label,
  hidden,
  children,
}: {
  label: string;
  hidden: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="text-right text-sm">
        {hidden ? <Redaction width="8rem" /> : children}
      </dd>
    </div>
  );
}

function EditForm({
  invoice,
  onSubmit,
  onCancel,
  submitting,
}: {
  invoice: Invoice;
  onSubmit: (payload: { clientRef?: string; memo?: string | null }) => void;
  onCancel: () => void;
  submitting: boolean;
}) {
  const [clientRef, setClientRef] = useState(invoice.clientRef);
  const [memo, setMemo] = useState(invoice.memo ?? '');
  const [descError, setDescError] = useState<string | null>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();

        if (!memo.trim()) {
          setDescError('Description is required');
          return;
        }

        setDescError(null);
        onSubmit({ clientRef, memo });
      }}
      className="flex flex-col gap-4"
    >
      <Input
        id="edit-client"
        label="Client name"
        value={clientRef}
        onChange={(e) => setClientRef(e.target.value)}
      />

      <Input
        id="edit-memo"
        label="Description"
        placeholder="Logo design — Q1"
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        error={descError ?? undefined}
      />

      <div className="flex gap-2">
        <Button type="submit" loading={submitting}>
          Save
        </Button>

        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
