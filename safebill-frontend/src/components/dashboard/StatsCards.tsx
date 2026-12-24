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

  const stats = [
    {
      label: 'Total invoiced',
      value: fmtShort(totalInvoiced),
      sub: `${invoices.length} invoice${invoices.length === 1 ? '' : 's'}`,
    },
    {
      label: 'Received',
      value: fmtShort(totalReceived),
      sub: `${paid.length} fully paid${partial.length ? `, ${partial.length} partial` : ''}`,
    },
    {
      label: 'Pending',
      value: fmtShort(totalPending),
      sub: `${pending.length} open`,
    },
    {
      label: 'Partial in flight',
      value: fmtShort(
        partial.reduce((s, i) => s + (i.amount - i.amountPaid), 0),
      ),
      sub: `${partial.length} awaiting balance`,
    },
  ];

  return (
    <section
      className="app-stagger grid grid-cols-2 gap-4 md:grid-cols-4"
      aria-label="Invoice totals"
    >
      {stats.map((stat, index) => (
        <Card key={stat.label} className="stat-card">
          <div className="stat-card__head">
            <span className="stat-card__index">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="stat-card__label">{stat.label}</span>
          </div>
          <div className="stat-card__value">{stat.value}</div>
          <div className="stat-card__sub">{stat.sub}</div>
        </Card>
      ))}
    </section>
  );
}
