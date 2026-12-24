import { useEffect, useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ConnectWallet } from '../wallet/ConnectWallet';
import { ArrowUpRight, BrandMark, ReceiptIcon } from '../landing/LandingIcons';
import {
  CloseIcon,
  GridIcon,
  InvoiceIcon,
  MenuIcon,
  SettingsIcon,
  SparkIcon,
  TransactionsIcon,
} from './AppIcons';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
}

const nav: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: GridIcon, end: true },
  { to: '/app/invoices', label: 'Invoices', icon: InvoiceIcon },
  { to: '/app/receipts', label: 'Receipts', icon: ReceiptIcon },
  { to: '/app/payments', label: 'Transactions', icon: TransactionsIcon },
  { to: '/app/assistant', label: 'Assistant', icon: SparkIcon },
  { to: '/app/settings', label: 'Settings', icon: SettingsIcon },
];

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/app"
      className="app-brand"
      aria-label="SafeBill dashboard"
      onClick={onNavigate}
    >
      <BrandMark className="app-brand__mark" />
      <span className="app-brand__text">
        <strong>SafeBill</strong>
        <small>private invoicing</small>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="app-nav" aria-label="Primary navigation">
      {nav.map((item) => {
        const Icon = item.icon;

        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `app-nav__link ${isActive ? 'is-active' : ''}`
            }
          >
            <Icon className="app-nav__icon" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

function WalletPanel() {
  return (
    <div className="app-sidebar__wallet">
      <p className="app-sidebar__eyebrow">Wallet</p>
      <div className="app-wallet">
        <ConnectWallet />
      </div>
    </div>
  );
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Lock body scroll while the drawer is open.
  useEffect(() => {
    if (!drawerOpen) return;

    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // Escape closes the drawer.
  useEffect(() => {
    if (!drawerOpen) return;

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };

    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [drawerOpen]);

  return (
    <div className="app-shell">
      <header className="app-mobilebar">
        <button
          type="button"
          aria-label="Open navigation"
          onClick={() => setDrawerOpen(true)}
          className="app-icon-button"
        >
          <MenuIcon className="app-icon" />
        </button>

        <Brand />

        <Link to="/app/invoices/new" className="app-mobilebar__cta">
          New invoice
        </Link>
      </header>

      <aside className="app-sidebar">
        <div className="app-sidebar__top">
          <Brand />
        </div>

        <p className="app-sidebar__eyebrow">Workspace</p>
        <NavLinks />

        <div className="app-sidebar__bottom">
          <div className="app-sidebar__signal">
            <span className="app-sidebar__signal-dot" aria-hidden="true" />
            Private by default
          </div>

          <WalletPanel />

          <Link to="/" className="app-sidebar__home">
            Back to website
            <ArrowUpRight className="app-sidebar__home-icon" />
          </Link>
        </div>
      </aside>

      {drawerOpen && (
        <div className="app-drawer">
          <div
            className="app-drawer__backdrop"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          <aside
            className="app-drawer__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <div className="app-drawer__top">
              <Brand onNavigate={() => setDrawerOpen(false)} />
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setDrawerOpen(false)}
                className="app-icon-button app-icon-button--drawer"
              >
                <CloseIcon className="app-icon" />
              </button>
            </div>

            <p className="app-sidebar__eyebrow">Workspace</p>
            <NavLinks onNavigate={() => setDrawerOpen(false)} />

            <div className="app-sidebar__bottom">
              <WalletPanel />
              <Link
                to="/"
                className="app-sidebar__home"
                onClick={() => setDrawerOpen(false)}
              >
                Back to website
                <ArrowUpRight className="app-sidebar__home-icon" />
              </Link>
            </div>
          </aside>
        </div>
      )}

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
