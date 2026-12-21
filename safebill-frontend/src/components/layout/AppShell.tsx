import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ConnectWallet } from '../wallet/ConnectWallet';

const nav = [
  { to: '/app', label: 'Dashboard', end: true },
  { to: '/app/payments', label: 'Transactions' },
  { to: '/app/assistant', label: 'Assistant' },
  { to: '/app/invoices', label: 'Invoices' },
  { to: '/app/receipts', label: 'Receipts' },
  { to: '/app/settings', label: 'Settings' },

];

function Brand() {
  return (
    <div className="px-2">
      <Link to="/app" className="font-medium tracking-tight">
        SafeBill
      </Link>
      <span className="ml-2 text-xs text-text-muted">private invoicing</span>
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {nav.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex min-h-11 items-center rounded-sm px-3 py-2 text-sm transition-colors duration-150
             ${isActive
               ? 'bg-surface text-text'
               : 'text-text-muted hover:bg-surface hover:text-text'}`
          }
        >
          {n.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  // Lock body scroll while the drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // Escape closes the drawer
  useEffect(() => {
    if (!drawerOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh bg-bg">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg px-4 lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setDrawerOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-sm text-text hover:bg-surface cursor-pointer"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
            <path
              d="M3 5h14M3 10h14M3 15h14"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <Link to="/app" className="font-medium tracking-tight">
          SafeBill
        </Link>
      </div>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-[220px] overflow-y-auto border-r border-line px-4 py-6 lg:block">
        <div className="mb-8">
          <Brand />
        </div>
        <NavLinks />
        <div className="mt-8 border-t border-line pt-6 px-2">
          <ConnectWallet />
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setDrawerOpen(false)}
            aria-hidden
          />
          <aside
            className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-r border-line bg-bg px-4 py-6 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
          >
            <div className="mb-8 flex items-start justify-between">
              <Brand />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-sm text-text-muted hover:bg-surface hover:text-text cursor-pointer"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                  <path
                    d="M5 5l10 10M15 5L5 15"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <NavLinks onNavigate={() => setDrawerOpen(false)} />
            <div className="mt-8 border-t border-line pt-6 px-2">
              <ConnectWallet />
            </div>
          </aside>
        </>
      )}

      {/* Main content */}
      <main className="px-4 pb-8 lg:ml-[220px] lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}