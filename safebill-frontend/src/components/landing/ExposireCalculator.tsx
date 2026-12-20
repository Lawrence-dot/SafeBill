import { useState } from 'react';

export function ExposureCalculator() {
  const [clients, setClients] = useState(6);
  const [invoice, setInvoice] = useState(2000);

  const monthly = clients * invoice;
  const annual = monthly * 12;

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(n);

  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-[1fr_1fr]">
      <div>
        <h2 className="text-2xl font-medium tracking-tight">
          What a competitor reads in ten seconds
        </h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-text-muted">
          Move the sliders to match your business. If you took payments on a public wallet,
          this is what someone could see without asking you anything.
        </p>

        <div className="mt-10 flex flex-col gap-6">
          <label className="block">
            <span className="flex items-baseline justify-between text-sm">
              <span className="text-text-muted">Clients per month</span>
              <span className="font-mono tabular">{clients}</span>
            </span>
            <input
              type="range"
              min={1}
              max={20}
              value={clients}
              onChange={(e) => setClients(Number(e.target.value))}
              className="mt-2 w-full accent-accent"
            />
          </label>

          <label className="block">
            <span className="flex items-baseline justify-between text-sm">
              <span className="text-text-muted">Average invoice</span>
              <span className="font-mono tabular">{fmt(invoice)}</span>
            </span>
            <input
              type="range"
              min={200}
              max={10000}
              step={100}
              value={invoice}
              onChange={(e) => setInvoice(Number(e.target.value))}
              className="mt-2 w-full accent-accent"
            />
          </label>
        </div>
      </div>

      <div className="rounded-md bg-surface p-6">
        <p className="text-xs text-text-muted">On a public wallet, visible to anyone</p>

        <dl className="mt-6 flex flex-col gap-6">
          <div>
            <dt className="text-xs text-text-muted">Active clients, by address</dt>
            <dd className="mt-1 font-mono text-2xl tabular">{clients}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Revenue, per month</dt>
            <dd className="mt-1 font-mono text-2xl tabular">{fmt(monthly)}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Revenue, per year</dt>
            <dd className="mt-1 font-mono text-2xl tabular">{fmt(annual)}</dd>
          </div>
        </dl>

        <p className="mt-6 text-xs leading-relaxed text-text-muted">
          With SafeBill, the number of clients and total revenue never appear on chain.
        </p>
      </div>
    </div>
  );
}