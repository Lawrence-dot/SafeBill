
import type { Invoice, PaymentSummary } from '../../api/invoices';
import { Card } from '../ui/Card';

const fmt = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtShort = (n: number) =>
  n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${fmt(n)}`;

function allPayments(invoices: Invoice[]): { date: string; amount: number }[] {
  const out: { date: string; amount: number }[] = [];

  for (const inv of invoices) {
    if (inv.payments && inv.payments.length > 0) {
      for (const p of inv.payments) {
        out.push({ date: p.detectedAt, amount: p.amount });
      }
    } else if (inv.status === 'paid' && inv.paidAt && inv.amountPaid > 0) {
      out.push({ date: inv.paidAt, amount: inv.amountPaid });
    } else if (inv.amountPaid > 0 && inv.createdAt) {
      out.push({ date: inv.createdAt, amount: inv.amountPaid });
    }
  }

  return out;
}

function getMonthStart(date: Date, offset: number) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

// ── Chart 1: Last 7 days received ─────────────────────────────────────────

export function Last7DaysChart({ invoices }: { invoices: Invoice[] }) {
  const payments = allPayments(invoices);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const daily = days.map((d) => {
    const nextDay = new Date(d);
    nextDay.setDate(nextDay.getDate() + 1);

    return payments
      .filter((p) => {
        const paymentDate = new Date(p.date);
        return paymentDate >= d && paymentDate < nextDay;
      })
      .reduce((s, p) => s + p.amount, 0);
  });

  const max = Math.max(...daily, 1);
  const hasAny = daily.some((a) => a > 0);
  const total = daily.reduce((s, a) => s + a, 0);

  return (
    <Card>
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Last 7 days received</h2>
        <span className="font-mono text-xs tabular text-text-muted">
          {fmt(total)} total
        </span>
      </div>

      {!hasAny ? (
        <p className="text-sm text-text-muted">
          No payments in the last 7 days. Share a payment link to see activity here.
        </p>
      ) : (
        <div className="grid grid-cols-7 gap-2">
          {daily.map((amount, i) => {
            const pct = (amount / max) * 100;

            return (
              <div key={i} className="flex min-w-0 flex-col items-center gap-2">
                <div className="flex h-28 w-full items-end">
                  <div
                    className="w-full rounded-t-sm bg-accent transition-all duration-300"
                    style={{ height: `${Math.max(pct, 3)}%` }}
                    title={`${days[i].toLocaleDateString('en-US', {
                      weekday: 'long',
                    })}: ${fmt(amount)}`}
                  />
                </div>
                <span className="text-xs text-text-muted">
                  {days[i].toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ── Chart 2: Invoice status distribution ──────────────────────────────────

export function StatusChart({ invoices }: { invoices: Invoice[] }) {
  const paid = invoices.filter((i) => i.status === 'paid').length;
  const partial = invoices.filter((i) => i.status === 'partiallypaid').length;
  const pending = invoices.filter((i) => i.status === 'pending').length;
  const expired = invoices.filter((i) => i.status === 'expired').length;
  const total = invoices.length;

  if (total === 0) {
    return (
      <Card>
        <h2 className="mb-6 text-sm font-medium">Invoice status</h2>
        <p className="text-sm text-text-muted">No invoices yet.</p>
      </Card>
    );
  }

  const segments = [
    { label: 'Paid', count: paid, cls: 'bg-success' },
    { label: 'Partially paid', count: partial, cls: 'bg-[var(--brand-air-force-blue)]' },
    { label: 'Pending', count: pending, cls: 'bg-text-muted' },
    { label: 'Expired', count: expired, cls: 'bg-danger' },
  ].filter((s) => s.count > 0);

  return (
    <Card>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-sm font-medium">Invoice status</h2>
        <span className="text-xs text-text-muted">{total} invoices</span>
      </div>

      <div className="mb-6 flex h-4 w-full overflow-hidden rounded-sm bg-bg">
        {segments.map((s) => (
          <div
            key={s.label}
            className={`${s.cls} transition-all duration-300`}
            style={{ width: `${(s.count / total) * 100}%` }}
            title={`${s.label}: ${s.count}`}
          />
        ))}
      </div>

      <dl className="flex flex-col gap-3 text-sm">
        {segments.map((s) => (
          <div key={s.label} className="flex items-baseline justify-between">
            <dt className="flex items-center gap-2">
              <span className={`inline-block h-2 w-2 rounded-sm ${s.cls}`} />
              <span className="text-text-muted">{s.label}</span>
            </dt>
            <dd className="font-mono tabular">
              {s.count}
              <span className="ml-2 text-xs text-text-muted">
                {Math.round((s.count / total) * 100)}%
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

// ── Chart 3: Monthly revenue ───────────────────────────────────────────────

export function MonthlyChart({ invoices }: { invoices: Invoice[] }) {
  const payments = allPayments(invoices);
  const now = new Date();

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = getMonthStart(now, i - 5);
    const nextMonth = getMonthStart(now, i - 4);

    const amount = payments
      .filter((p) => {
        const pd = new Date(p.date);
        return pd >= d && pd < nextMonth;
      })
      .reduce((s, p) => s + p.amount, 0);

    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      amount,
    };
  });

  const max = Math.max(...months.map((m) => m.amount), 1);
  const total = months.reduce((s, m) => s + m.amount, 0);
  const hasAny = months.some((m) => m.amount > 0);

  return (
    <Card>
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Monthly revenue</h2>
        <span className="font-mono text-xs tabular text-text-muted">
          {fmt(total)} total
        </span>
      </div>

      {!hasAny ? (
        <p className="text-sm text-text-muted">No payments in the last 6 months.</p>
      ) : (
        <div className="grid grid-cols-6 gap-3">
          {months.map((m) => {
            const pct = (m.amount / max) * 100;

            return (
              <div key={m.key} className="flex min-w-0 flex-col items-center gap-2">
                <div className="flex h-28 w-full items-end">
                  <div
                    className="w-full rounded-t-sm bg-accent transition-all duration-300"
                    style={{ height: `${Math.max(pct, 3)}%` }}
                    title={`${m.label}: ${fmt(m.amount)}`}
                  />
                </div>
                <span className="text-xs text-text-muted">{m.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ── Chart 4: Top clients by revenue ───────────────────────────────────────

export function TopClientsChart({ invoices }: { invoices: Invoice[] }) {
  const byClient = new Map<string, number>();

  for (const inv of invoices) {
    if (inv.amountPaid <= 0) continue;

    byClient.set(
      inv.clientRef,
      (byClient.get(inv.clientRef) ?? 0) + inv.amountPaid,
    );
  }

  const top = Array.from(byClient.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const max = top[0]?.[1] ?? 1;

  return (
    <Card>
      <h2 className="mb-6 text-sm font-medium">Top clients by revenue</h2>

      {top.length === 0 ? (
        <p className="text-sm text-text-muted">No payments yet.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {top.map(([name, amount]) => (
            <div key={name}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{name}</span>
                <span className="shrink-0 font-mono tabular text-text-muted">
                  {fmtShort(amount)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-sm bg-bg">
                <div
                  className="h-full rounded-sm bg-accent transition-all duration-300"
                  style={{ width: `${(amount / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Chart 5: Monthly invoice volume ───────────────────────────────────────

export function InvoiceVolumeChart({ invoices }: { invoices: Invoice[] }) {
  const now = new Date();

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = getMonthStart(now, i - 5);
    const nextMonth = getMonthStart(now, i - 4);

    const count = invoices.filter((inv) => {
      const created = new Date(inv.createdAt);
      return created >= d && created < nextMonth;
    }).length;

    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      count,
    };
  });

  const max = Math.max(...months.map((m) => m.count), 1);
  const total = months.reduce((s, m) => s + m.count, 0);

  return (
    <Card>
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Invoice volume</h2>
        <span className="text-xs text-text-muted">{total} invoices</span>
      </div>

      {total === 0 ? (
        <p className="text-sm text-text-muted">No invoices created in the last 6 months.</p>
      ) : (
        <div className="grid grid-cols-6 gap-3">
          {months.map((m) => (
            <div key={m.key} className="flex min-w-0 flex-col items-center gap-2">
              <div className="flex h-28 w-full items-end">
                <div
                  className="w-full rounded-t-sm bg-accent transition-all duration-300"
                  style={{ height: `${Math.max((m.count / max) * 100, m.count ? 3 : 0)}%` }}
                  title={`${m.label}: ${m.count} invoices`}
                />
              </div>
              <span className="text-xs text-text-muted">{m.label}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Chart 6: Collected vs outstanding ─────────────────────────────────────

export function CollectedOutstandingChart({ invoices }: { invoices: Invoice[] }) {
  const totalInvoiced = invoices.reduce((s, inv) => s + inv.amount, 0);
  const totalCollected = invoices.reduce((s, inv) => s + inv.amountPaid, 0);
  const outstanding = Math.max(totalInvoiced - totalCollected, 0);

  const max = Math.max(totalInvoiced, 1);
  const collectedPct = (totalCollected / max) * 100;
  const outstandingPct = (outstanding / max) * 100;

  return (
    <Card>
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Collected vs outstanding</h2>
        <span className="text-xs text-text-muted">
          {invoices.length} invoices
        </span>
      </div>

      {invoices.length === 0 ? (
        <p className="text-sm text-text-muted">No invoice data available.</p>
      ) : (
        <>
          <div className="mb-6 flex h-4 w-full overflow-hidden rounded-sm bg-bg">
            {collectedPct > 0 && (
              <div
                className="h-full bg-success"
                style={{ width: `${collectedPct}%` }}
                title={`Collected: ${fmt(totalCollected)}`}
              />
            )}
            {outstandingPct > 0 && (
              <div
                className="h-full bg-[var(--brand-air-force-blue)]"
                style={{ width: `${outstandingPct}%` }}
                title={`Outstanding: ${fmt(outstanding)}`}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
                <span className="h-2 w-2 rounded-sm bg-success" />
                Collected
              </div>
              <p className="font-mono text-lg tabular">{fmt(totalCollected)}</p>
              <p className="mt-1 text-xs text-text-muted">
                {totalInvoiced > 0
                  ? `${collectedPct.toFixed(1)}% of invoiced`
                  : '0% of invoiced'}
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
                <span className="h-2 w-2 rounded-sm bg-[var(--brand-air-force-blue)]" />
                Outstanding
              </div>
              <p className="font-mono text-lg tabular">{fmt(outstanding)}</p>
              <p className="mt-1 text-xs text-text-muted">
                {totalInvoiced > 0
                  ? `${outstandingPct.toFixed(1)}% of invoiced`
                  : '0% of invoiced'}
              </p>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

// ── Optional: payments activity strip ─────────────────────────────────────

export function PaymentsSummaryStrip({ invoices }: { invoices: Invoice[] }) {
  const payments: PaymentSummary[] = invoices.flatMap((i) => i.payments ?? []);
  const totalReceived = payments.reduce((s, p) => s + p.amount, 0);
  const paymentCount = payments.length;

  if (paymentCount === 0) return null;

  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="text-xs text-text-muted">Payments received</p>
          <p className="mt-1 font-mono text-2xl tabular">
            {fmt(totalReceived)}{' '}
            <span className="text-base text-text-muted">USDC</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-text-muted">Transactions</p>
          <p className="mt-1 font-mono text-2xl tabular">{paymentCount}</p>
        </div>
      </div>
    </Card>
  );
}
