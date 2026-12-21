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
} from '../components/dashboard/Charts';
import { useProfile } from '../hooks/useProfile';
import { QuickCreateInvoice } from '../components/invoices/QuickCreateinvoice';
import PrivateBalanceTest from '../components/PrivateBalanceTest';

export function DashboardPage() {
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', { includePayments: true }],
    queryFn: () => invoicesApi.list({ includePayments: true }),
  });
  const { data: profile } = useProfile();

  if (isLoading) return <Spinner />;

  const recent = invoices.slice(0, 5);

  const fmt = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="max-w-6xl">
      <header className="sticky top-14 lg:top-0 z-10 bg-bg pt-4 lg:pt-8 pb-6 mb-4">
        <h1 className="text-2xl font-medium tracking-tight">Dashboard</h1>
            {profile?.businessName && (
          <p className="mt-1 text-sm font-medium">{profile.businessName}</p>
        )}
        <p className="mt-2 text-sm text-text-muted">
          Balances, activity, and a fresh invoice one click away.
        </p>
      </header>

      <PrivateBalanceTest />

      <BalanceCards />

      <StatsCards invoices={invoices} />

      <div className="mb-6">
        <QuickCreateInvoice />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Last7DaysChart invoices={invoices} />
        <MonthlyChart invoices={invoices} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <StatusChart invoices={invoices} />
        <TopClientsChart invoices={invoices} />
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-medium">Recent invoices</h2>
          <Link to="/app/invoices" className="text-xs text-text-muted hover:text-text">
            View all
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="text-sm text-text-muted">
            No invoices yet. Use the quick create above to make your first one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-sm">
              <thead>
                <tr className="text-left text-xs text-text-muted">
                  <th className="pb-3 pr-4 font-normal">Client</th>
                  <th className="pb-3 pr-4 font-normal">Amount</th>
                  <th className="pb-3 pr-4 font-normal hidden sm:table-cell">Paid</th>
                  <th className="pb-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((inv) => (
                  <tr key={inv.id} className="border-t border-line">
                    <td className="py-3 pr-4 font-medium">
                      <Link to={`/app/invoices/${inv.id}`} className="hover:text-accent">
                        {inv.clientRef}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular whitespace-nowrap">
                      {fmt(inv.amountPaid)}
                      <span className="text-text-muted"> / {fmt(inv.amount)}</span>
                      <span className="ml-1 text-text-muted">{inv.currency}</span>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular text-text-muted hidden sm:table-cell whitespace-nowrap">
                      {inv.paidAt
                        ? new Date(inv.paidAt).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={inv.status} />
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