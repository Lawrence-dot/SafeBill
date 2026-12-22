
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAccount, useSignMessage } from 'wagmi';
import { useHinkal } from '../hooks/useHinkal';
import { ensureWalletSession } from '../lib/walletAuth';
import { ConnectWallet } from '../components/wallet/ConnectWallet';
import {
  ACTIVE_CHAIN_ID,
  BNB_CHAIN_ID,
} from '../lib/wagmi';

type SessionState = 'idle' | 'checking' | 'ready' | 'error';

const SUPPORTED_CHAIN_IDS = [ACTIVE_CHAIN_ID, BNB_CHAIN_ID];

export function AuthGuard() {
  const { isConnected, address, chainId, status: accountStatus } = useAccount();
  const { status: hinkalStatus, error: hinkalError } = useHinkal();
  const { signMessageAsync } = useSignMessage();
  const location = useLocation();

  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const signedFor = useRef<string | null>(null);

  const isSupportedNetwork = SUPPORTED_CHAIN_IDS.includes(Number(chainId));

  useEffect(() => {
    if (!isConnected || !address || !isSupportedNetwork) return;
    if (hinkalStatus !== 'ready') return;

    const key = `${address.toLowerCase()}:${attempt}`;

    if (signedFor.current === key) return;

    signedFor.current = key;

    setSessionState('checking');
    setSessionError(null);

    ensureWalletSession(address, signMessageAsync)
      .then(() => setSessionState('ready'))
      .catch((e: unknown) => {
        signedFor.current = null;
        setSessionError(
          e instanceof Error ? e.message : 'Could not create a session.',
        );
        setSessionState('error');
      });
  }, [
    isConnected,
    address,
    isSupportedNetwork,
    hinkalStatus,
    attempt,
    signMessageAsync,
  ]);

  useEffect(() => {
    signedFor.current = null;
    setSessionState('idle');
    setSessionError(null);
  }, [address]);

  if (
    accountStatus === 'connecting' ||
    accountStatus === 'reconnecting'
  ) {
    return <CenteredMessage text="Reconnecting your wallet…" />;
  }

  if (!isConnected) {
    return (
      <Navigate
        to="/connect"
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (!isSupportedNetwork) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <p className="text-sm text-text-muted">
            SafeBill supports Arc Testnet and BNB Smart Chain. Switch your
            wallet to either supported network to continue.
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
        action={
          <Link to="/connect" className="text-text underline">
            Reconnect
          </Link>
        }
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
            className="cursor-pointer text-text underline"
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
  message,
  action,
}: {
  message: string;
  action: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg px-6">
      <div className="max-w-sm text-center">
        <p className="text-sm text-danger">{message}</p>
        <p className="mt-2 text-sm text-text-muted">{action}</p>
      </div>
    </div>
  );
}
