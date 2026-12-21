import { useAccount } from 'wagmi';
import { useEffect, useState } from 'react';
import { isAddress } from 'viem';
import { initHinkal, getHinkal, clearHinkal } from '../lib/hinkal';
import { wagmiConfig, ACTIVE_CHAIN } from '../lib/wagmi';

type Status = 'idle' | 'initializing' | 'ready' | 'error';

// Shared across every component that calls useHinkal(), so only one init runs at a time
let pendingInit: Promise<void> | null = null;
let initializedFor: string | null = null;

export function useHinkal() {
  const { address, chainId, connector, status: accountStatus } = useAccount();
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const ready =
      accountStatus === 'connected' &&
      !!connector &&
      !!address &&
      isAddress(address) &&
      chainId === ACTIVE_CHAIN.id;

    if (!ready) {
      // Only wipe the session on a real disconnect, not while reconnecting or on the wrong chain
      if (accountStatus === 'disconnected') {
        clearHinkal();
        initializedFor = null;
        pendingInit = null;
      }
      setStatus('idle');
      return;
    }

    const key = `${address.toLowerCase()}:${chainId}`;

    if (getHinkal() && initializedFor === key) {
      setStatus('ready');
      return;
    }

    // Account or chain changed: drop the old session
    if (initializedFor && initializedFor !== key) {
      clearHinkal();
      initializedFor = null;
      pendingInit = null;
    }

    if (!pendingInit) {
      pendingInit = initHinkal(connector, wagmiConfig)
        .then(() => {
          initializedFor = key;
        })
        .finally(() => {
          pendingInit = null;
        });
    }

    setStatus('initializing');
    setError(null);

    pendingInit
      .then(() => {
        if (!cancelled) setStatus('ready');
      })
      .catch((e) => {
        if (!cancelled) {
          setStatus('error');
          setError(e?.message ?? 'Could not initialise Hinkal');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accountStatus, address, chainId, connector]);

  return { status, error, session: getHinkal() };
}