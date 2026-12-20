import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { invoicesApi, type InvoiceStatus } from '../api/invoices';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { StatusBadge } from '../components/ui/Badge';

type Filter = 'all' | InvoiceStatus;

export function InvoicesPage() {
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => invoicesApi.list(),
  });

  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const counts: Record<Filter, number> = useMemo(
    () => ({
      all: invoices.length,
      pending: invoices.filter((i) => i.status === 'pending').length,
      partiallypaid: invoices.filter((i) => i.status === 'partiallypaid').length,
      paid: invoices.filter((i) => i.status === 'paid').length,
      expired: invoices.filter((i) => i.status === 'expired').length,
    }),
    [invoices]
  );

  const filtered = useMemo(() => {
    let list = invoices;
    if (filter !== 'all') list = list.filter((i) => i.status === filter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (i) =>
          i.clientRef.toLowerCase().includes(q) ||
          i.id.toLowerCase().includes(q)
      );
    }
    return list;
  }, [invoices, filter, search]);

  if (isLoading) return <Spinner />;

  const fmt = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const filterOptions: Filter[] = ['all', 'pending', 'partiallypaid', 'paid', 'expired'];

  return (
    <div className="max-w-6xl">
      <header className="sticky top-14 lg:top-0 z-10 bg-bg pt-4 lg:pt-8 pb-6 mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Invoices</h1>
          <p className="mt-2 text-sm text-text-muted">Every invoice you have created.</p>
        </div>
        <Link to="/app/invoices/new" className="self-start sm:self-auto">
          <Button>New invoice</Button>
        </Link>
      </header>

      <Card>
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div role="tablist" className="flex w-full overflow-x-auto rounded-sm bg-bg p-1 md:w-auto">
            {filterOptions.map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`min-h-11 flex-1 whitespace-nowrap rounded-sm px-4 py-2 text-sm transition-colors duration-150 cursor-pointer md:flex-none
                  ${filter === f ? 'bg-surface-2 text-text' : 'text-text-muted hover:text-text'}`}
              >
                {f === 'partiallypaid'
                  ? 'Partial'
                  : f.charAt(0).toUpperCase() + f.slice(1)}
                <span className="ml-1.5 text-xs text-text-muted tabular">{counts[f]}</span>
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client or invoice id"
            aria-label="Search invoices"
            className="min-h-11 w-full rounded-sm border border-line bg-bg px-3 py-2 text-sm
                       text-text placeholder:text-text-muted md:w-72
                       focus:border-accent focus:outline-none"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-text-muted">
              {invoices.length === 0
                ? 'No invoices yet. Create one to get started.'
                : 'No invoices match your filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-xs text-text-muted">
                  <th className="pb-3 pr-4 font-normal">Client</th>
                  <th className="pb-3 pr-4 font-normal">Amount</th>
                  <th className="pb-3 pr-4 font-normal hidden md:table-cell">Description</th>
                  <th className="pb-3 pr-4 font-normal hidden sm:table-cell">Created</th>
                  <th className="pb-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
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
                    <td className="max-w-xs truncate py-3 pr-4 text-text-muted hidden md:table-cell">
                      {inv.memo ?? '—'}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular text-text-muted hidden sm:table-cell whitespace-nowrap">
                      {new Date(inv.createdAt).toLocaleDateString()}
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