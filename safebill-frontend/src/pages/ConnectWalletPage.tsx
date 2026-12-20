import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { useHinkal } from '../hooks/useHinkal';
import { ConnectWallet } from '../components/wallet/ConnectWallet';

export function ConnectWalletPage() {
  const { isConnected } = useAccount();
  const { status, error } = useHinkal();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';

  // Already connected and private session ready → straight to the app.
  if (isConnected && status === 'ready') {
    return <Navigate to={from} replace />;
  }

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-6 text-text">
      <div className="w-full max-w-sm">
        <Link to="/" className="text-base font-medium tracking-tight">
          SafeBill
        </Link>

        <h1 className="mt-10 text-2xl font-medium tracking-tight">Connect a wallet</h1>
        <p className="mt-2 text-sm text-text-muted">
          Your wallet signs invoices privately on this device. SafeBill never sees your keys.
        </p>

        <div className="mt-8 rounded-md bg-surface p-6">
          <ConnectWallet />

          {isConnected && status === 'initializing' && (
            <p className="mt-4 text-sm text-text-muted">
              Preparing your private session…
            </p>
          )}

          {isConnected && status === 'error' && (
            <p className="mt-4 text-sm text-danger" role="alert">
              {error ?? 'Could not start a Hinkal session. Reconnect your wallet.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}