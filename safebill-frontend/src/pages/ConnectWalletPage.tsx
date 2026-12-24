import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { useHinkal } from '../hooks/useHinkal';
import { ConnectWallet } from '../components/wallet/ConnectWallet';
import {
  ArrowUpRight,
  BrandMark,
  LockIcon,
  ShieldCheck,
} from '../components/landing/LandingIcons';
import './LandingPage.css';
import './ConnectWalletPage.css';

const POINTS = [
  {
    number: '01',
    title: 'Your keys stay yours.',
    copy: 'You approve every action from the wallet you already use. SafeBill never receives your private key or seed phrase.',
  },
  {
    number: '02',
    title: 'Two signatures, no transaction.',
    copy: 'On your first visit you sign two free messages: one unlocks your private balance and one signs you in. Neither costs gas or moves funds.',
  },
  {
    number: '03',
    title: 'Your books stay private.',
    copy: 'Balances, invoices, and receipts live behind your wallet — not on a public profile for everyone to browse.',
  },
];

export function ConnectWalletPage() {
  const { isConnected } = useAccount();
  const { status, error } = useHinkal();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';

  // Already connected and private session ready → straight to the app.
  if (isConnected && status === 'ready') {
    return <Navigate to={from} replace />;
  }

  const waitingForSession =
    isConnected && (status === 'initializing' || status === 'idle');

  return (
    <div className="landing-page connect-page">
      <div className="connect-page__halo" aria-hidden="true" />
      <div className="connect-page__ring" aria-hidden="true" />

      <header className="connect-page__nav">
        <div className="landing-wrap connect-page__nav-inner">
          <Link to="/" className="landing-brand" aria-label="SafeBill home">
            <BrandMark className="landing-brand__mark" />
            <span>SafeBill</span>
          </Link>

          <Link to="/" className="connect-page__back">
            Back to home
            <ArrowUpRight className="connect-page__back-icon" />
          </Link>
        </div>
      </header>

      <main className="landing-wrap connect-page__main">
        <section className="connect-page__copy" aria-labelledby="connect-heading">
          <p className="landing-eyebrow">
            <span className="landing-eyebrow__dot" aria-hidden="true" />
            Secure wallet access
          </p>

          <h1 id="connect-heading" className="connect-page__heading">
            Your wallet.
            <br />
            <em>Your books.</em>
            <br />
            Nobody else&rsquo;s feed.
          </h1>

          <p className="connect-page__desc">
            Connect the wallet you already use to open your private SafeBill
            workspace. Your client list, rates, and revenue stay yours.
          </p>

          <ul className="connect-points">
            {POINTS.map((point) => (
              <li key={point.number} className="connect-points__item">
                <span className="connect-points__number">{point.number}</span>
                <div>
                  <strong>{point.title}</strong>
                  <span>{point.copy}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="connect-page__panel-wrap" aria-label="Wallet connection">
          <div className="connect-page__panel">
            <div className="connect-page__panel-top">
              <span className="landing-kicker">Wallet access</span>
              <span className="connect-page__step">
                {isConnected ? '02' : '01'} / 02
              </span>
            </div>

            <h2>Connect a wallet</h2>
            <p className="connect-page__panel-desc">
              This is how SafeBill knows it&rsquo;s you. Pick a wallet you already
              use — there is no SafeBill password to create.
            </p>

            <div className="connect-page__wallet">
              <ConnectWallet />
            </div>

            {waitingForSession && (
              <p className="connect-page__status" role="status">
                <span className="connect-page__status-dot" aria-hidden="true" />
                Preparing your private session…
              </p>
            )}

            {isConnected && status === 'error' && (
              <p className="connect-page__error" role="alert">
                {error ?? 'Could not start a Hinkal session. Reconnect your wallet.'}
              </p>
            )}

            <ol className="connect-steps" aria-label="Connection steps">
              <li className={isConnected ? 'is-done' : 'is-current'}>
                <span className="connect-steps__number">
                  {isConnected ? '✓' : '01'}
                </span>
                <div>
                  <strong>Connect your wallet</strong>
                  <span>Choose any wallet you already use.</span>
                </div>
              </li>
              <li className={isConnected ? 'is-current' : ''}>
                <span className="connect-steps__number">02</span>
                <div>
                  <strong>Sign in privately</strong>
                  <span>One free signature. No transaction, no gas.</span>
                </div>
              </li>
            </ol>

            <div className="connect-page__networks">
              <span>USDT · BNB Chain</span>
              <span>USDC · Arc Testnet</span>
            </div>
          </div>

          <p className="connect-page__assurance">
            <ShieldCheck className="connect-page__assurance-icon" />
            <span>SafeBill never receives your private key or seed phrase.</span>
            <LockIcon className="connect-page__assurance-lock" />
          </p>
        </section>
      </main>

      <footer className="connect-page__footer">
        <div className="landing-wrap connect-page__footer-inner">
          <span>© {new Date().getFullYear()} SafeBill</span>
          <span>Private by default. Built on Hinkal.</span>
        </div>
      </footer>
    </div>
  );
}
