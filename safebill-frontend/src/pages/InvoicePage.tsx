
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { invoicesApi, type InvoiceStatus } from '../api/invoices';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { StatusBadge } from '../components/ui/Badge';
import { downloadPdf } from '../api/downloadPdf';

type Filter = 'all' | InvoiceStatus;
type CurrencyFilter = 'all' | string;

const columns =
  'sm:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_6rem_6.5rem] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_minmax(0,1.2fr)_6rem_6.5rem]';

export function InvoicesPage() {
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => invoicesApi.list(),
  });

  const [filter, setFilter] = useState<Filter>('all');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyFilter>('all');
  const [search, setSearch] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const currencies = useMemo(
    () => Array.from(new Set(invoices.map((invoice) => invoice.currency))).sort(),
    [invoices]
  );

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

    if (filter !== 'all') {
      list = list.filter((i) => i.status === filter);
    }

    if (currencyFilter !== 'all') {
      list = list.filter((i) => i.currency === currencyFilter);
    }

    const q = search.trim().toLowerCase();

    if (q) {
      list = list.filter(
        (i) =>
          i.clientRef.toLowerCase().includes(q) ||
          i.id.toLowerCase().includes(q)
      );
    }

    return list;
  }, [invoices, filter, currencyFilter, search]);

  const handleExport = async () => {
    try {
      setIsExporting(true);

      const pdf = await invoicesApi.exportHistory({
        status: filter === 'all' ? undefined : filter,
        q: search.trim() || undefined,
      });

      downloadPdf(
        pdf,
        `safebill-invoices-${new Date().toISOString().slice(0, 10)}.pdf`
      );
    } catch (error) {
      console.error('Invoice export failed:', error);
      alert('Could not export invoice history. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) return <Spinner />;

  const fmt = (n: number) =>
    n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const filterOptions: Filter[] = [
    'all',
    'pending',
    'partiallypaid',
    'paid',
    'expired',
  ];

  return (
    <div className="w-full max-w-6xl">
      <header className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="app-kicker">Billing / history</p>
          <h1 className="mt-2 text-2xl font-medium tracking-tight">Invoices</h1>
          <p className="app-page-subtitle">
            Every invoice you have created.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? 'Exporting...' : 'Export PDF'}
          </Button>

          <Link to="/app/invoices/new" className="self-start sm:self-auto">
            <Button>New invoice</Button>
          </Link>
        </div>
      </header>

      <Card>
        <div className="mb-6 flex flex-col gap-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div
              role="tablist"
              className="flex w-full min-w-0 shrink-0 gap-1 overflow-x-auto rounded-pill bg-bg p-1 xl:w-auto"
            >
              {filterOptions.map((f) => (
                <button
                  key={f}
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={`min-h-11 flex-1 whitespace-nowrap rounded-pill px-3 sm:px-4 py-2 text-sm transition-colors duration-150 cursor-pointer xl:flex-none
                    ${
                      filter === f
                        ? 'bg-surface-2 text-text'
                        : 'text-text-muted hover:text-text'
                    }`}
                >
                  {f === 'partiallypaid'
                    ? 'Partial'
                    : f.charAt(0).toUpperCase() + f.slice(1)}
                  <span className="ml-1.5 text-xs text-text-muted tabular">
                    {counts[f]}
                  </span>
                </button>
              ))}
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by client or invoice id"
              aria-label="Search invoices"
              className="min-h-11 w-full rounded-sm border border-line bg-bg px-3 py-2 text-base sm:text-sm
                         text-text placeholder:text-text-muted
                         focus:border-accent focus:outline-none xl:w-72"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label
              htmlFor="currency-filter"
              className="text-sm text-text-muted"
            >
              Currency
            </label>

            <select
              id="currency-filter"
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="min-h-10 w-full rounded-sm border border-line bg-bg px-3 py-2 text-sm text-text focus:border-accent focus:outline-none sm:w-40"
            >
              <option value="all">All currencies</option>
              {currencies.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </div>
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
          <>
            <div
              aria-hidden="true"
              className={`hidden sm:grid ${columns} gap-x-4 pb-3 text-xs text-text-muted`}
            >
              <span>Client</span>
              <span>Amount</span>
              <span className="hidden md:block">Description</span>
              <span>Created</span>
              <span>Status</span>
            </div>

            <ul>
              {filtered.map((inv) => (
                <li
                  key={inv.id}
                  className="border-t border-line first:border-t-0 sm:first:border-t"
                >
                  <Link
                    to={`/app/invoices/${inv.id}`}
                    className={`grid grid-cols-[minmax(0,1fr)_auto] ${columns} items-center gap-x-4 gap-y-1 py-3 text-sm hover:bg-text/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-text`}
                  >
                    <span className="col-start-1 row-start-1 truncate font-medium">
                      {inv.clientRef}
                    </span>
                    <span className="col-start-1 row-start-2 font-mono tabular sm:col-start-2 sm:row-start-1">
                      {fmt(inv.amountPaid)}
                      <span className="text-text-muted">
                        {' '}
                        / {fmt(inv.amount)}
                      </span>
                      <span className="ml-1 text-text-muted">
                        {inv.currency}
                      </span>
                    </span>
                    <span className="hidden truncate text-text-muted md:col-start-3 md:row-start-1 md:block">
                      {inv.memo ?? '—'}
                    </span>
                    <span className="col-start-2 row-start-2 justify-self-end font-mono text-xs tabular text-text-muted whitespace-nowrap sm:col-start-3 sm:row-start-1 sm:justify-self-start sm:text-sm md:col-start-4">
                      {new Date(inv.createdAt).toLocaleDateString()}
                    </span>
                    <span className="col-start-2 row-start-1 justify-self-end sm:col-start-4 sm:justify-self-start md:col-start-5">
                      <StatusBadge status={inv.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
