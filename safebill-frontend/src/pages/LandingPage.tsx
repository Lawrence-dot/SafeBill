import { Link } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { QRCodeSVG } from 'qrcode.react';
import { InvoiceViewToggle } from '../components/landing/InvoiceViewToggle';
import { ReceiptCheckDemo } from '../components/landing/ReceiptCheckDemo';
import { FaqList } from '../components/landing/FaqList';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import {
  ArrowDown,
  ArrowUpRight,
  BrandMark,
  ChartIcon,
  LinkIcon,
  LockIcon,
  ReceiptIcon,
  ShieldCheck,
} from '../components/landing/LandingIcons';
import './LandingPage.css';

const NAV_LINKS = [
  { href: '#privacy', label: 'Privacy' },
  { href: '#receipts', label: 'Receipts' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#faq', label: 'FAQ' },
];

export function LandingPage() {
  useRevealOnScroll();
  const { isConnected } = useAccount();
  const target = isConnected ? '/app' : '/connect';
  const primaryLabel = isConnected ? 'Open dashboard' : 'Start invoicing';
  const year = new Date().getFullYear();

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <div className="landing-wrap landing-nav__inner">
          <Link to="/" className="landing-brand" aria-label="SafeBill home">
            <BrandMark className="landing-brand__mark" />
            <span>SafeBill</span>
          </Link>

          <nav className="landing-nav__links" aria-label="Landing page">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="landing-nav__actions">
            <Link to={target} className="landing-nav__cta">
              {isConnected ? 'Dashboard' : 'Connect wallet'}
              <ArrowUpRight className="landing-nav__cta-icon" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero" aria-labelledby="hero-heading">
          <div className="landing-wrap landing-hero__grid">
            <div className="landing-hero__copy">
              <p className="landing-eyebrow">
                <span className="landing-eyebrow__dot" aria-hidden="true" />
                Private invoicing for independent businesses
              </p>

              <h1 id="hero-heading" className="landing-hero__heading">
                Get paid.
                <br />
                <em>Keep the rest</em>
                <br />
                to yourself.
              </h1>

              <p className="landing-hero__desc">
                Send a private payment link. Receive stablecoins into a shielded
                balance. Issue a receipt that looks like your business — not a
                public wallet.
              </p>

              <div className="landing-actions">
                <Link to={target} className="landing-button landing-button--primary">
                  {primaryLabel}
                  <ArrowUpRight className="landing-button__icon" />
                </Link>
                <a href="#receipts" className="landing-button landing-button--quiet">
                  See a receipt checked
                  <ArrowDown className="landing-button__icon" />
                </a>
              </div>

              <ul className="landing-assurances" aria-label="SafeBill at a glance">
                <li>No client account required</li>
                <li>USDT on BNB Chain</li>
                <li>USDC on Arc Testnet</li>
              </ul>
            </div>

            <div
              className="landing-hero__stage"
              role="img"
              aria-label="Example SafeBill receipt for 2,400 USDT with a matching SHA-256 fingerprint"
            >
              <div className="landing-hero__halo" aria-hidden="true" />
              <div className="landing-hero__ring landing-hero__ring--one" aria-hidden="true" />
              <div className="landing-hero__ring landing-hero__ring--two" aria-hidden="true" />

              <div className="landing-balance-card">
                <span className="landing-balance-card__icon" aria-hidden="true">
                  <LockIcon />
                </span>
                <span className="landing-balance-card__copy">
                  <small>Private balance</small>
                  <strong>12,840.00 USDT</strong>
                </span>
                <span className="landing-balance-card__tag">Only you</span>
              </div>

              <div className="landing-receipt">
                <div className="landing-receipt__topline">
                  <span>SafeBill receipt</span>
                  <span>Example</span>
                </div>

                <div className="landing-receipt__status">
                  <span>Payment received</span>
                  <span className="landing-receipt__paid">
                    <i aria-hidden="true" />
                    Paid
                  </span>
                </div>

                <p className="landing-receipt__label">Amount received</p>
                <p className="landing-receipt__amount">
                  2,400.00 <span>USDT</span>
                </p>

                <div className="landing-receipt__rule" />

                <dl className="landing-receipt__rows">
                  <div>
                    <dt>Issued by</dt>
                    <dd>Northstar Studio</dd>
                  </div>
                  <div>
                    <dt>Client</dt>
                    <dd>
                      <span className="landing-receipt__mask" aria-hidden="true" />
                    </dd>
                  </div>
                  <div>
                    <dt>Paid</dt>
                    <dd>18 Dec 2026</dd>
                  </div>
                  <div>
                    <dt>Receipt</dt>
                    <dd className="landing-receipt__mono">SB-P-4A2F-C91D</dd>
                  </div>
                </dl>

                <div className="landing-receipt__rule landing-receipt__rule--dashed" />

                <div className="landing-receipt__bottom">
                  <div className="landing-receipt__verified">
                    <span className="landing-receipt__verified-icon" aria-hidden="true">
                      <ShieldCheck />
                    </span>
                    <span>
                      <strong>Fingerprint matches</strong>
                      <small>Core details checked</small>
                    </span>
                  </div>
                  <span className="landing-receipt__qr">
                    <QRCodeSVG
                      value="https://safebill.app/verify/SB-P-4A2F-C91D"
                      size={54}
                      level="M"
                      bgColor="transparent"
                      fgColor="#585123"
                    />
                  </span>
                </div>
              </div>

              <span className="landing-hero__scribble" aria-hidden="true">
                scan. check. done.
              </span>
            </div>
          </div>
        </section>

        <section
          id="privacy"
          className="landing-section landing-section--privacy"
          aria-labelledby="privacy-heading"
        >
          <div className="landing-wrap">
            <div className="landing-section-heading" data-reveal>
              <div>
                <p className="landing-kicker">01 / A quieter ledger</p>
                <h2 id="privacy-heading">
                  The ledger is public.
                  <br />
                  <em>Your business doesn&apos;t have to be.</em>
                </h2>
              </div>
              <p className="landing-section-heading__aside">
                Every payment you accept adds another line to a public record.
                SafeBill gives your business a private side of the page.
              </p>
            </div>

            <InvoiceViewToggle />
          </div>
        </section>

        <section
          id="receipts"
          className="landing-section landing-section--receipts"
          aria-labelledby="receipts-heading"
        >
          <div className="landing-wrap">
            <div className="landing-receipts-panel">
              <ReceiptCheckDemo />
            </div>
          </div>
        </section>

        <section
          id="features"
          className="landing-section landing-section--features"
          aria-labelledby="features-heading"
        >
          <div className="landing-wrap">
            <div
              className="landing-section-heading landing-section-heading--center"
              data-reveal
            >
              <div>
                <p className="landing-kicker">03 / The working parts</p>
                <h2 id="features-heading">
                  Less admin.
                  <br />
                  <em>More “paid.”</em>
                </h2>
              </div>
              <p className="landing-section-heading__aside">
                The essentials of getting paid and keeping records, without the
                enterprise software around them.
              </p>
            </div>

            <div className="landing-features">
              <article
                className="landing-feature landing-feature--wide landing-feature--dark landing-delay-1"
                data-reveal
              >
                <div className="landing-feature__icon">
                  <LinkIcon />
                </div>
                <h3>One invoice. One fresh address.</h3>
                <p>
                  Every invoice gets a dedicated Hinkal receive address. Your
                  client pays from a wallet they already use — no SafeBill
                  account, no long onboarding.
                </p>

                <div className="landing-payment-link" aria-hidden="true">
                  <span className="landing-payment-link__top">
                    <span>Private payment link</span>
                    <span className="landing-payment-link__live">
                      <i />
                      Ready
                    </span>
                  </span>
                  <span className="landing-payment-link__url">
                    safebill.app/pay/<strong>0x7d91…a42c</strong>
                  </span>
                  <span className="landing-payment-link__meta">
                    Invoice #04 <span>·</span> 500.00 USDC <span>·</span> once
                  </span>
                </div>
              </article>

              <article
                className="landing-feature landing-feature--narrow landing-feature--tint landing-delay-2"
                data-reveal
              >
                <div className="landing-feature__icon">
                  <ReceiptIcon />
                </div>
                <h3>Receipts that look like your business.</h3>
                <p>
                  Add your logo and an accent colour. Write the note that
                  belongs on the job. Print it, export a PDF, or email it
                  straight to your client.
                </p>
                <div className="landing-brand-swatches" aria-hidden="true">
                  <span style={{ background: '#E1CE7A' }} />
                  <span style={{ background: '#FBFFB9' }} />
                  <span style={{ background: '#FDD692' }} />
                  <span style={{ background: '#F58549' }} />
                  <span style={{ background: '#754F44' }} />
                  <span className="landing-brand-swatches__label">
                    Your colour, your receipt
                  </span>
                </div>
              </article>

              <article
                className="landing-feature landing-feature--narrow landing-feature--paper landing-delay-3"
                data-reveal
              >
                <div className="landing-feature__icon">
                  <ShieldCheck />
                </div>
                <h3>Proof you can actually check.</h3>
                <p>
                  Each receipt carries a SHA-256 fingerprint. The public
                  verification page recomputes it in the browser — and shows a
                  clear warning when the details no longer match.
                </p>
                <a href="#receipts" className="landing-text-link">
                  See the check in action
                  <ArrowUpRight className="landing-text-link__icon" />
                </a>
              </article>

              <article
                className="landing-feature landing-feature--wide landing-feature--tint landing-feature--workflow landing-delay-4"
                data-reveal
              >
                <div>
                  <div className="landing-feature__icon">
                    <ChartIcon />
                  </div>
                  <h3>Every payment, accounted for.</h3>
                  <p>
                    Track pending, partial, and paid invoices alongside your
                    transaction history and receipts. Your dashboard keeps the
                    whole job — and the whole quarter — in view.
                  </p>
                </div>

                <div className="landing-workflow" aria-hidden="true">
                  <div className="landing-workflow__row">
                    <span>Invoice #04</span>
                    <span>500.00 USDC</span>
                    <span className="landing-workflow__pill landing-workflow__pill--paid">
                      Paid
                    </span>
                  </div>
                  <div className="landing-workflow__row">
                    <span>Invoice #05</span>
                    <span>1,200.00 USDT</span>
                    <span className="landing-workflow__pill landing-workflow__pill--partial">
                      Partial
                    </span>
                  </div>
                  <div className="landing-workflow__row">
                    <span>Invoice #06</span>
                    <span>750.00 USDT</span>
                    <span className="landing-workflow__pill">Pending</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="landing-section landing-section--how"
          aria-labelledby="how-heading"
        >
          <div className="landing-wrap">
            <div className="landing-how__heading" data-reveal>
              <p className="landing-kicker landing-kicker--on-dark">
                04 / From handshake to receipt
              </p>
              <h2 id="how-heading">
                Three steps.
                <br />
                <em>No public breadcrumbs.</em>
              </h2>
            </div>

            <ol className="landing-steps">
              <li data-reveal className="landing-delay-1">
                <span className="landing-step__number">01</span>
                <h3>Write the invoice</h3>
                <p>
                  Add the client, amount, memo, and currency. SafeBill creates a
                  fresh receive address for that invoice.
                </p>
              </li>
              <li data-reveal className="landing-delay-2">
                <span className="landing-step__number">02</span>
                <h3>Share one link</h3>
                <p>
                  Your client connects a wallet and pays in the currency you
                  chose. No SafeBill account, no long onboarding.
                </p>
              </li>
              <li data-reveal className="landing-delay-3">
                <span className="landing-step__number">03</span>
                <h3>Send the receipt</h3>
                <p>
                  Once payment confirms, add a note and email or download a
                  receipt with your branding and a verification link.
                </p>
              </li>
            </ol>

            <div className="landing-how__footer" data-reveal>
              <p>
                One quiet workflow from “work done” to proof of payment.
              </p>
              <Link to={target} className="landing-button landing-button--light">
                {primaryLabel}
                <ArrowUpRight className="landing-button__icon" />
              </Link>
            </div>
          </div>
        </section>

        <section
          id="faq"
          className="landing-section landing-section--faq"
          aria-labelledby="faq-heading"
        >
          <div className="landing-wrap landing-faq__layout">
            <div className="landing-faq__intro" data-reveal>
              <p className="landing-kicker">05 / Straight answers</p>
              <h2 id="faq-heading">
                Good questions.
                <br />
                <em>Clear answers.</em>
              </h2>
              <p>
                What your clients see, how verification works, and where your
                money actually lives.
              </p>
              <Link to={target} className="landing-text-link">
                {isConnected ? 'Open your dashboard' : 'Try it with an invoice'}
                <ArrowUpRight className="landing-text-link__icon" />
              </Link>
            </div>

            <FaqList />
          </div>
        </section>

        <section className="landing-final" aria-labelledby="closing-heading">
          <div className="landing-wrap">
            <div className="landing-final__card" data-reveal>
              <div className="landing-final__copy">
                <p className="landing-kicker landing-kicker--on-dark">
                  Quietly better invoicing
                </p>
                <h2 id="closing-heading">
                  Your next invoice can be
                  <br />
                  <em>private by default.</em>
                </h2>
                <p>
                  Connect a wallet, create an invoice, and send a receipt you are
                  proud to put your name on.
                </p>
                <div className="landing-actions">
                  <Link to={target} className="landing-button landing-button--light">
                    {primaryLabel}
                    <ArrowUpRight className="landing-button__icon" />
                  </Link>
                </div>
              </div>

              <div className="landing-final__stamp" aria-hidden="true">
                <div className="landing-final__stamp-inner">
                  <ShieldCheck />
                  <span>Paid. Private.</span>
                  <small>SafeBill</small>
                </div>
              </div>

              <div className="landing-final__glow" aria-hidden="true" />
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap landing-footer__inner">
          <Link to="/" className="landing-brand landing-brand--footer">
            <BrandMark className="landing-brand__mark" />
            <span>SafeBill</span>
          </Link>

          <p className="landing-footer__line">
            Private invoices. Receipts you can check. Built on Hinkal.
          </p>

          <nav className="landing-footer__links" aria-label="Footer">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
            <Link to={target}>{isConnected ? 'Dashboard' : 'Connect'}</Link>
          </nav>

          <p className="landing-footer__copyright">© {year} SafeBill</p>
        </div>
      </footer>
    </div>
  );
}
