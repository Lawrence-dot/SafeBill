import { Link } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { Button } from '../components/ui/Button';
import { Redaction } from '../components/ui/Redaction';
import { InvoiceViewToggle } from '../components/landing/InvoiceViewToggle';
import { ReceiptDemo } from '../components/landing/ReceiptDemo';
import { FaqList } from '../components/landing/FaqList';
import { ExposureCalculator } from '../components/landing/ExposireCalculator';

export function LandingPage() {
  const { isConnected } = useAccount();
  const target = isConnected ? '/app' : '/connect';
  const label = isConnected ? 'Open dashboard' : 'Connect a wallet';

  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="text-base font-medium tracking-tight">
          SafeBill
        </Link>
        <Link to={target}>
          <Button variant="ghost">{label}</Button>
        </Link>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-24 md:pt-24">
          <div className="grid grid-cols-1 gap-12 md:grid-cols-[1.2fr_1fr]">
            <div>
              <h1 className="text-5xl font-medium leading-[1.05] tracking-tight md:text-6xl">
                Get paid privately.
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-text-muted">
                SafeBill is invoicing for freelancers on BNB Chain. Clients pay a link with
                any wallet. Funds land in a shielded balance, not on your public address.
              </p>
              <div className="mt-8">
                <Link to={target}>
                  <Button>{label}</Button>
                </Link>
              </div>
            </div>

            <div className="rounded-md bg-surface p-6">
              <div className="mb-6 flex items-center justify-between text-xs">
                <span className="font-mono text-text-muted">Invoice #04</span>
                <span className="text-text-muted">Public view</span>
              </div>
              <dl className="flex flex-col gap-4 font-mono text-sm">
                <div className="flex items-baseline justify-between">
                  <dt className="text-text-muted">Client</dt>
                  <dd><Redaction width="7rem" /></dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-text-muted">Amount</dt>
                  <dd><Redaction width="5rem" /></dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-text-muted">Vault</dt>
                  <dd className="tabular">0x1a2b…c4d5</dd>
                </div>
              </dl>
              <p className="mt-6 text-xs leading-relaxed text-text-muted">
                This is what a block explorer shows. The client name and amount are not on chain.
              </p>
            </div>
          </div>
        </section>

        {/* Problem framing */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-medium tracking-tight">
              What your clients can see
            </h2>
            <p className="mt-4 text-base leading-relaxed text-text-muted">
              On a public chain, a freelancer&rsquo;s wallet is an open ledger. Every client
              can see who else you invoice, what you charge, and how much you have earned
              this quarter.
            </p>
            <p className="mt-8 max-w-xl text-xl leading-relaxed">
              A designer quotes 4,000 USDC. The client says, &ldquo;I know you charge more for
              the bigger agencies.&rdquo; The designer never told them that.
            </p>
          </div>
        </section>

        {/* Interactive: public vs private view */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <InvoiceViewToggle />
        </section>

        {/* Interactive: exposure calculator */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <ExposureCalculator />
        </section>

        {/* How SafeBill works */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="text-2xl font-medium tracking-tight">How SafeBill works</h2>
          <ol className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-3">
            <li>
              <span className="font-mono text-xs text-text-muted">1</span>
              <h3 className="mt-3 text-base font-medium">Create an invoice</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                Enter a client name and an amount. SafeBill asks Hinkal for a fresh receive
                address, dedicated to this invoice.
              </p>
            </li>
            <li>
              <span className="font-mono text-xs text-text-muted">2</span>
              <h3 className="mt-3 text-base font-medium">Client pays a link</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                Your client opens the link, connects any wallet, and pays. They never need a
                SafeBill account. The payment lands in your shielded balance.
              </p>
            </li>
            <li>
              <span className="font-mono text-xs text-text-muted">3</span>
              <h3 className="mt-3 text-base font-medium">Prove income on your terms</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                When an accountant or lender asks, export a read-only viewing key scoped to
                one invoice. They verify that payment and nothing else.
              </p>
            </li>
          </ol>
        </section>

        {/* Interactive: receipt / selective disclosure */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <ReceiptDemo />
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <FaqList />
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-medium tracking-tight">
              Invoicing that does not leak your business.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-text-muted">
              Connect a wallet, create your first invoice, and see what a client pays into.
            </p>
            <div className="mt-8">
              <Link to={target}>
                <Button>{label}</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-8 text-sm text-text-muted">
          <span>SafeBill: private invoicing on BNB Chain</span>
          <Link to={target} className="text-text hover:text-accent">
            {label}
          </Link>
        </div>
      </footer>
    </div>
  );
}