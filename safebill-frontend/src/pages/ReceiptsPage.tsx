import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { receiptsApi } from '../api/receipts';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';

export function ReceiptsPage() {
  const { data: receipts = [], isLoading } = useQuery({
    queryKey: ['receipts'],
    queryFn: receiptsApi.list,
  });

  if (isLoading) return <Spinner />;

  const fmt = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="max-w-6xl">
      <header className="sticky top-14 lg:top-0 z-10 bg-bg pt-4 lg:pt-8 pb-6 mb-4">
        <h1 className="text-2xl font-medium tracking-tight">Receipts</h1>
        <p className="mt-2 text-sm text-text-muted">
          Stored proof of each payment received.
        </p>
      </header>

      <Card>
        {receipts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-text-muted">
              No receipts yet. Generate one from a paid invoice.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-text-muted">
                  <th className="pb-3 pr-4 font-normal">Receipt</th>
                  <th className="pb-3 pr-4 font-normal">Client</th>
                  <th className="pb-3 pr-4 font-normal">Amount</th>
                  <th className="pb-3 pr-4 font-normal hidden sm:table-cell">Paid</th>
                  <th className="pb-3 font-normal"></th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="py-3 pr-4 font-mono text-xs tabular">
                      {r.receiptNumber}
                    </td>
                    <td className="py-3 pr-4 font-medium">{r.clientName}</td>
                    <td className="py-3 pr-4 font-mono tabular whitespace-nowrap">
                      {fmt(r.amount)} {r.currency}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular text-text-muted hidden sm:table-cell whitespace-nowrap">
                      {new Date(r.paidAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        to={`/app/receipts/${r.id}`}
                        className="text-xs text-text-muted hover:text-text"
                      >
                        View receipt →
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