
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { receiptsApi } from '../api/receipts';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { downloadPdf } from '../api/downloadPdf';

const columns =
  'sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1.2fr)_6rem_1rem]';

const fmt = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function ReceiptsPage() {
  const { data: receipts = [], isLoading } = useQuery({
    queryKey: ['receipts'],
    queryFn: receiptsApi.list,
  });

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    try {
      setIsExporting(true);

      const pdf = await receiptsApi.exportHistory();

      downloadPdf(
        pdf,
        `safebill-receipts-${new Date().toISOString().slice(0, 10)}.pdf`
      );
    } catch (error) {
      console.error('Receipt export failed:', error);
      alert('Could not export receipt history. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) return <Spinner />;

  return (
    <div className="w-full max-w-6xl">
      <header className="sticky top-14 lg:top-0 z-10 bg-bg pt-4 lg:pt-8 pb-4 sm:pb-6 mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Receipts</h1>
          <p className="mt-2 text-sm text-text-muted">
            Stored proof of each payment received.
          </p>
        </div>

        <Button
          variant="ghost"
          onClick={handleExport}
          disabled={isExporting}
        >
          {isExporting ? 'Exporting...' : 'Export PDF'}
        </Button>
      </header>

      <Card>
        {receipts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-text-muted">
              No receipts yet. Generate one from a paid invoice.
            </p>
          </div>
        ) : (
          <>
            <div
              aria-hidden="true"
              className={`hidden sm:grid ${columns} gap-x-4 pb-3 text-xs text-text-muted`}
            >
              <span>Receipt</span>
              <span>Client</span>
              <span>Amount</span>
              <span>Paid</span>
            </div>

            <ul>
              {receipts.map((r) => (
                <li
                  key={r.id}
                  className="border-t border-line first:border-t-0 sm:first:border-t"
                >
                  <Link
                    to={`/app/receipts/${r.id}`}
                    className={`group grid grid-cols-[minmax(0,1fr)_auto] ${columns} items-center gap-x-4 gap-y-1 py-3 text-sm hover:bg-text/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-text`}
                  >
                    <span className="col-start-1 row-start-1 truncate font-medium sm:col-start-2">
                      {r.clientName}
                    </span>

                    <span className="col-start-2 row-start-1 text-right font-mono tabular whitespace-nowrap sm:col-start-3 sm:text-left">
                      <span className="block">
                        {fmt(r.amount)} {r.currency}
                      </span>

                      {r.kind === 'payment' &&
                        r.relayFee != null &&
                        r.netAmount != null && (
                          <span className="mt-1 block text-xs text-text-muted">
                            Fee: {fmt(r.relayFee)} · Net:{' '}
                            {fmt(r.netAmount)}
                          </span>
                        )}
                    </span>

                    <span className="col-start-1 row-start-2 truncate font-mono text-xs tabular text-text-muted sm:row-start-1 sm:text-text">
                      {r.receiptNumber}
                    </span>

                    <span className="col-start-2 row-start-2 text-right font-mono text-xs tabular text-text-muted whitespace-nowrap sm:col-start-4 sm:row-start-1 sm:text-left sm:text-sm">
                      {new Date(r.paidAt).toLocaleDateString()}
                    </span>

                    <span
                      aria-hidden="true"
                      className="hidden text-text-muted group-hover:text-text sm:col-start-5 sm:row-start-1 sm:block"
                    >
                      →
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
