import type { Invoice } from '../../api/invoices';
import { Card } from '../ui/Card';

interface Props {
  invoices: Invoice[];
}

export function StatsCards({ invoices }: Props) {
  const paid = invoices.filter((i) => i.status === 'paid');
  const partial = invoices.filter((i) => i.status === 'partiallypaid');
  const pending = invoices.filter((i) => i.status === 'pending');

  const totalInvoiced = invoices.reduce((s, i) => s + i.amount, 0);
  const totalReceived = invoices.reduce((s, i) => s + i.amountPaid, 0);
  const totalPending = pending.reduce((s, i) => s + i.amount, 0);

  const fmtShort = (n: number) =>
    n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${n.toFixed(2)}`;

  return (
    <section className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
      <StatCard
        label="Total invoiced"
        value={fmtShort(totalInvoiced)}
        sub={`${invoices.length} invoice${invoices.length === 1 ? '' : 's'}`}
      />
      <StatCard
        label="Received"
        value={fmtShort(totalReceived)}
        sub={`${paid.length} fully paid${partial.length ? `, ${partial.length} partial` : ''}`}
      />
      <StatCard
        label="Pending"
        value={fmtShort(totalPending)}
        sub={`${pending.length} open`}
      />
      <StatCard
        label="Partial in flight"
        value={fmtShort(partial.reduce((s, i) => s + (i.amount - i.amountPaid), 0))}
        sub={`${partial.length} awaiting balance`}
      />
    </section>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <div className="text-xs text-text-muted">{label}</div>
      <div className="mt-2 font-mono text-2xl tabular">{value}</div>
      <div className="mt-1 text-xs text-text-muted">{sub}</div>
    </Card>
  );
}