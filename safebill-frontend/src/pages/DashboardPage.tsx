
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { invoicesApi } from '../api/invoices';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { StatusBadge } from '../components/ui/Badge';
import { BalanceCards } from '../components/dashboard/BalanceCards';
import { StatsCards } from '../components/dashboard/StatsCards';
import {
  Last7DaysChart,
  StatusChart,
  MonthlyChart,
  TopClientsChart,
  InvoiceVolumeChart,
  CollectedOutstandingChart,
} from '../components/dashboard/Charts';
import { useProfile } from '../hooks/useProfile';
import { QuickCreateInvoice } from '../components/invoices/QuickCreateinvoice';

const fmt = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function DashboardPage() {
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', { includePayments: true }],
    queryFn: () => invoicesApi.list({ includePayments: true }),
  });

  const { data: profile } = useProfile();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const recentInvoices = [...invoices]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime(),
    )
    .slice(0, 5);

  const recentPayments = invoices
    .flatMap((invoice) =>
      (invoice.payments ?? []).map((payment) => ({
        ...payment,
        invoiceId: invoice.id,
        clientRef: invoice.clientRef,
        currency: invoice.currency,
      })),
    )
    .sort(
      (a, b) =>
        new Date(b.detectedAt).getTime() -
        new Date(a.detectedAt).getTime(),
    )
    .slice(0, 5);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Page header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Welcome back
            {profile?.businessName ? `, ${profile.businessName}` : ''}.
            Here's your business overview.
          </p>
        </div>

        <QuickCreateInvoice />
      </header>

      {/* Wallet balances */}
      <BalanceCards />

      {/* AI Assistant */}
      <Link
        to="/app/assistant"
        className="group flex items-center justify-between gap-4 rounded-sm border border-border bg-surface p-4 transition-colors hover:border-accent/50 sm:p-5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-accent/10 text-accent">
            <span className="text-xl">✦</span>
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-medium">
              Your AI Assistant
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Get financial insights, ask questions, or create invoices using natural language.
            </p>
          </div>
        </div>

        <span className="shrink-0 text-sm font-medium text-accent transition-transform group-hover:translate-x-1">
          <span className="hidden sm:inline">Open Assistant →</span>
          <span className="sm:hidden">Open →</span>
        </span>
      </Link>

      {/* Business statistics */}
      <StatsCards invoices={invoices} />

      {/* Revenue analytics */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Revenue analytics
        </h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Last7DaysChart invoices={invoices} />
          <MonthlyChart invoices={invoices} />
        </div>
      </section>

      {/* Invoice analytics */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Invoice analytics
        </h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <StatusChart invoices={invoices} />
          <InvoiceVolumeChart invoices={invoices} />
        </div>
      </section>

      {/* Collection analytics */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Collections and clients
        </h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CollectedOutstandingChart invoices={invoices} />
          <TopClientsChart invoices={invoices} />
        </div>
      </section>

      {/* Recent payments */}
      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium">Recent payments</h2>
            <p className="mt-1 text-xs text-text-muted">
              Latest payments received, including relay fees.
            </p>
          </div>
        </div>

        {recentPayments.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">
            No payments received yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-text-muted">
                  <th className="pb-3 pr-4 font-medium">Client</th>
                  <th className="pb-3 pr-4 font-medium">Net received</th>
                  <th className="pb-3 pr-4 font-medium">Relay fee</th>
                  <th className="pb-3 pr-4 font-medium">Gross payment</th>
                  <th className="pb-3 pr-4 font-medium">Date</th>
                  <th className="pb-3 font-medium" />
                </tr>
              </thead>

              <tbody>
                {recentPayments.map((payment) => {
                  const netAmount = payment.amount ?? 0;
                  const relayFee = payment.relayFee ?? 0;
                  const grossAmount = netAmount + relayFee;

                  return (
                    <tr
                      key={payment.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="py-4 pr-4 font-medium">
                        {payment.clientRef}
                      </td>

                      <td className="py-4 pr-4 font-mono tabular">
                        {payment.currency} {fmt(netAmount)}
                      </td>

                      <td className="py-4 pr-4 font-mono tabular text-text-muted">
                        {payment.currency} {fmt(relayFee)}
                      </td>

                      <td className="py-4 pr-4 font-mono tabular font-medium">
                        {payment.currency} {fmt(grossAmount)}
                      </td>

                      <td className="py-4 pr-4 whitespace-nowrap text-text-muted">
                        {new Date(payment.detectedAt).toLocaleDateString()}
                      </td>

                      <td className="py-4 text-right">
                        <Link
                          to={`/invoices/${payment.invoiceId}`}
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Recent invoices */}
      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium">Recent invoices</h2>
            <p className="mt-1 text-xs text-text-muted">
              Your latest invoice activity.
            </p>
          </div>

          <Link
            to="/app/invoices"
            className="text-xs font-medium text-accent hover:underline"
          >
            View all →
          </Link>
        </div>

        {recentInvoices.length === 0 ? (
          <p className="py-8 text-center text-sm text-text-muted">
            No invoices yet. Create your first invoice to get started.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-text-muted">
                  <th className="pb-3 pr-4 font-medium">Client</th>
                  <th className="pb-3 pr-4 font-medium">Amount</th>
                  <th className="pb-3 pr-4 font-medium">Paid</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Date</th>
                  <th className="pb-3 font-medium" />
                </tr>
              </thead>

              <tbody>
                {recentInvoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="py-4 pr-4 font-medium">
                      {invoice.clientRef}
                    </td>

                    <td className="py-4 pr-4 font-mono tabular">
                      {fmt(invoice.amount)}
                    </td>

                    <td className="py-4 pr-4 font-mono tabular">
                      {fmt(invoice.amountPaid)}
                    </td>

                    <td className="py-4 pr-4">
                      <StatusBadge status={invoice.status} />
                    </td>

                    <td className="py-4 pr-4 whitespace-nowrap text-text-muted">
                      {new Date(invoice.createdAt).toLocaleDateString()}
                    </td>

                    <td className="py-4 text-right">
                      <Link
                        to={`/invoices/${invoice.id}`}
                        className="text-xs font-medium text-accent hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
