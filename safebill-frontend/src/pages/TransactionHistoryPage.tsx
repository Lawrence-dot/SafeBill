import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { transactionsApi } from '../api/transactions';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import type { TransactionHistoryItem } from '../api/transactions';
import { downloadPdf } from '../api/downloadPdf';

const formatAmount = (amount: number, currency: string) =>
  `${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  })} ${currency}`;

const formatDate = (date: string) =>
  new Date(date).toLocaleString();

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Completed: 'bg-success/10 text-success',
    Pending: 'bg-accent/10 text-accent',
    Authorized: 'bg-accent/10 text-accent',
    Failed: 'bg-danger/10 text-danger',
  };

  return (
    <span
      className={`rounded-sm px-2 py-1 text-xs ${
        styles[status] ?? 'bg-surface text-text-muted'
      }`}
    >
      {status}
    </span>
  );
}

function TransactionRow({
  transaction,
}: {
  transaction: TransactionHistoryItem;
}) {
  const [expanded, setExpanded] = useState(false);
  const incoming = transaction.direction === 'Incoming';

  return (
    <>
      <tr className="border-b border-line last:border-0">
        <td className="py-4 pr-4">
          <div className="font-medium">
            {incoming ? 'Payment received' : 'Private withdrawal'}
          </div>
          <div className="mt-1 text-xs text-text-muted">
            {incoming
              ? transaction.reference || 'Incoming payment'
              : transaction.recipientAddress
                ? `${transaction.recipientAddress.slice(0, 8)}...${transaction.recipientAddress.slice(-6)}`
                : 'Private balance'}
          </div>
        </td>

        <td className="py-4 pr-4 font-mono whitespace-nowrap">
          <span className={incoming ? 'text-success' : 'text-text'}>
            {incoming ? '+' : '-'}
            {formatAmount(
              incoming ? transaction.netAmount : transaction.grossAmount,
              transaction.currency,
            )}
          </span>
        </td>

        <td className="py-4 pr-4">
          <StatusBadge status={transaction.status} />
        </td>

        <td className="py-4 pr-4 whitespace-nowrap text-xs text-text-muted">
          {formatDate(transaction.createdAt)}
        </td>

        <td className="py-4 text-right">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="text-xs text-accent hover:underline"
          >
            {expanded ? 'Hide' : 'Details'}
          </button>
        </td>
      </tr>

      {expanded && (
        <tr className="border-b border-line bg-surface/50">
          <td colSpan={5} className="p-4">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <p className="text-text-muted">Transaction ID</p>
                <p className="mt-1 break-all font-mono">{transaction.id}</p>
              </div>

              <div>
                <p className="text-text-muted">Direction</p>
                <p className="mt-1">{transaction.direction}</p>
              </div>

              <div>
                <p className="text-text-muted">Gross amount</p>
                <p className="mt-1">
                  {formatAmount(transaction.grossAmount, transaction.currency)}
                </p>
              </div>

              <div>
                <p className="text-text-muted">Fee</p>
                <p className="mt-1">
                  {formatAmount(transaction.feeAmount, transaction.currency)}
                </p>
              </div>

              <div>
                <p className="text-text-muted">Net amount</p>
                <p className="mt-1">
                  {formatAmount(transaction.netAmount, transaction.currency)}
                </p>
              </div>

              <div>
                <p className="text-text-muted">Chain ID</p>
                <p className="mt-1">{transaction.chainId}</p>
              </div>

              {transaction.transactionHash && (
                <div className="sm:col-span-2">
                  <p className="text-text-muted">Transaction hash</p>
                  <a
                    href={`https://testnet.arcscan.app/tx/${transaction.transactionHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block break-all text-accent hover:underline"
                  >
                    {transaction.transactionHash}
                  </a>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function TransactionHistoryPage() {
  const [direction, setDirection] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['transaction-history', direction, status, search, page],
    queryFn: () =>
      transactionsApi.getHistory({
        direction: direction || undefined,
        status: status || undefined,
        search: search || undefined,
        page,
        pageSize: 20,
      }),
  });

  const handleExport = async () => {
    try {
      setIsExporting(true);

      const pdf = await transactionsApi.exportHistory({
        direction: direction || undefined,
        status: status || undefined,
        search: search || undefined,
      });

      downloadPdf(
        pdf,
        `safebill-transactions-${new Date().toISOString().slice(0, 10)}.pdf`,
      );
    } catch (error) {
      console.error('Transaction export failed:', error);
      alert('Could not export transaction history. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const transactions = data?.transactions ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 py-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          Transaction history
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Track payments received and withdrawals from your private balance.
        </p>
      </header>

      <Card>
        <div className="flex flex-col gap-4">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search references or transaction hashes..."
            className="w-full rounded-sm border border-border bg-bg px-3 py-3 text-sm outline-none focus:border-accent"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs text-text-muted">
                Transaction type
              </label>
              <select
                value={direction}
                onChange={(e) => {
                  setDirection(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-sm border border-border bg-bg px-3 py-3 text-sm"
              >
                <option value="">All transactions</option>
                <option value="Incoming">Incoming payments</option>
                <option value="Outgoing">Outgoing withdrawals</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-xs text-text-muted">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-sm border border-border bg-bg px-3 py-3 text-sm"
              >
                <option value="">All statuses</option>
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
                <option value="Failed">Failed</option>
                <option value="Authorized">Authorized</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium">All transactions</h2>
            <p className="mt-1 text-xs text-text-muted">
              {data?.totalCount ?? 0} transactions found
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={handleExport}
              disabled={isExporting}
            >
              {isExporting ? 'Exporting...' : 'Export PDF'}
            </Button>

            <Button variant="ghost" onClick={() => refetch()}>
              Refresh
            </Button>
          </div>
        </div>

        {isLoading ? (
          <p className="py-10 text-center text-sm text-text-muted">
            Loading transactions...
          </p>
        ) : isError ? (
          <div className="py-10 text-center">
            <p className="text-sm text-danger">
              Could not load transaction history.
            </p>
            <Button className="mt-3" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : transactions.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted">
            No transactions found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-text-muted">
                  <th className="pb-3 pr-4 font-medium">Transaction</th>
                  <th className="pb-3 pr-4 font-medium">Amount</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Date</th>
                  <th className="pb-3 text-right font-medium">Details</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((transaction) => (
                  <TransactionRow
                    key={`${transaction.direction}-${transaction.id}`}
                    transaction={transaction}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && !isError && data && data.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
            <p className="text-xs text-text-muted">
              Page {data.page} of {data.totalPages}
            </p>

            <div className="flex gap-2">
              <Button
                variant="ghost"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <Button
                variant="ghost"
                disabled={page >= data.totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}