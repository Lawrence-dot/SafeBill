import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAccount, useSignMessage } from 'wagmi';
import { useHinkal } from '../hooks/useHinkal';
import { ensureWalletSession } from '../lib/walletAuth';
import { ConnectWallet } from '../components/wallet/ConnectWallet';
import { ACTIVE_CHAIN_ID } from '../lib/wagmi';

type SessionState = 'idle' | 'checking' | 'ready' | 'error';

export function AuthGuard() {
  const { isConnected, address, chainId, status: accountStatus } = useAccount();
  const { status: hinkalStatus, error: hinkalError } = useHinkal();
  const { signMessageAsync } = useSignMessage();
  const location = useLocation();

  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Remembers which address/attempt already requested a signature,
  // so StrictMode or re-renders can't send a second sign request
  const signedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!isConnected || !address) return;
    if (hinkalStatus !== 'ready') return;

    const key = `${address.toLowerCase()}:${attempt}`;
    if (signedFor.current === key) return;
    signedFor.current = key;

    setSessionState('checking');
    setSessionError(null);

    ensureWalletSession(address, signMessageAsync)
      .then(() => setSessionState('ready'))
      .catch((e: unknown) => {
        signedFor.current = null; // allow a retry
        setSessionError(e instanceof Error ? e.message : 'Could not create a session.');
        setSessionState('error');
      });
  }, [isConnected, address, hinkalStatus, attempt, signMessageAsync]);

  // Reset when the wallet disconnects or the account changes
  useEffect(() => {
    if (!isConnected) {
      signedFor.current = null;
      setSessionState('idle');
    }
  }, [isConnected, address]);

  if (accountStatus === 'connecting' || accountStatus === 'reconnecting') {
    return <CenteredMessage text="Reconnecting your wallet…" />;
  }

  if (!isConnected) {
    return <Navigate to="/connect" state={{ from: location.pathname }} replace />;
  }

  if (Number(chainId) !== ACTIVE_CHAIN_ID) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <p className="text-sm text-text-muted">
            SafeBill runs on Sepolia. Switch your wallet's network to continue.
          </p>
          <ConnectWallet />
        </div>
      </div>
    );
  }

  if (hinkalStatus === 'idle' || hinkalStatus === 'initializing') {
    return <CenteredMessage text="Preparing your private session…" />;
  }

  if (hinkalStatus === 'error') {
    return (
      <CenteredError
        message={hinkalError ?? 'Could not start a Hinkal session.'}
        action={<Link to="/connect" className="text-text underline">Reconnect</Link>}
      />
    );
  }

  if (sessionState === 'idle' || sessionState === 'checking') {
    return <CenteredMessage text="Signing in…" />;
  }

  if (sessionState === 'error') {
    return (
      <CenteredError
        message={sessionError ?? 'Sign-in failed.'}
        action={
          <button
            onClick={() => setAttempt((n) => n + 1)}
            className="text-text underline cursor-pointer"
          >
            Try again
          </button>
        }
      />
    );
  }

  return <Outlet />;
}

function CenteredMessage({ text }: { text: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg">
      <p className="text-sm text-text-muted">{text}</p>
    </div>
  );
}

function CenteredError({
  message, action,
}: { message: string; action: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg px-6">
      <div className="max-w-sm text-center">
        <p className="text-sm text-danger">{message}</p>
        <p className="mt-2 text-sm text-text-muted">{action}</p>
      </div>
    </div>
  );
}