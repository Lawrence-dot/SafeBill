import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAccount, useSignMessage } from 'wagmi';
import { useHinkal } from '../hooks/useHinkal';
import { ensureWalletSession } from '../lib/walletAuth';

type SessionState = 'idle' | 'checking' | 'ready' | 'error';

export function AuthGuard() {
  const { isConnected, address, status: accountStatus } = useAccount();
  const { status: hinkalStatus } = useHinkal();
  const { signMessageAsync } = useSignMessage();
  const location = useLocation();

  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConnected || !address) return;
    if (hinkalStatus !== 'ready') return;

    let cancelled = false;
    setSessionState('checking');
    setSessionError(null);

    ensureWalletSession(address, signMessageAsync)
      .then(() => { if (!cancelled) setSessionState('ready'); })
      .catch((e: unknown) => {
        if (cancelled) return;
        setSessionError(e instanceof Error ? e.message : 'Could not create a session.');
        setSessionState('error');
      });

    return () => { cancelled = true; };
  }, [isConnected, address, hinkalStatus, signMessageAsync]);

  if (accountStatus === 'connecting' || accountStatus === 'reconnecting') {
    return <CenteredMessage text="Reconnecting your wallet…" />;
  }

  if (!isConnected) {
    return <Navigate to="/connect" state={{ from: location.pathname }} replace />;
  }

  if (hinkalStatus === 'idle' || hinkalStatus === 'initializing') {
    return <CenteredMessage text="Preparing your private session…" />;
  }

  if (hinkalStatus === 'error') {
    return (
      <CenteredError
        message="Could not start a Hinkal session."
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
            onClick={() => setSessionState('idle')}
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