import { useAccount } from 'wagmi';
import { useEffect, useState } from 'react';
import { isAddress } from 'viem';
import { initHinkal, getHinkal, clearHinkal } from '../lib/hinkal';
import { wagmiConfig, ACTIVE_CHAIN_ID } from '../lib/wagmi';
import { showErr } from '../lib/debug';

type Status = 'idle' | 'initializing' | 'ready' | 'error';

// Shared across every component that calls useHinkal(), so only one init runs at a time
let pendingInit: Promise<void> | null = null;
let initializedFor: string | null = null;

// TEMPORARY: logs any wallet request that fails, with its method and params
async function attachLogger(connector: any) {
  const provider: any = await connector.getProvider();
  if (!provider || provider.__logged) return;
  const orig = provider.request.bind(provider);
  provider.request = async (args: any) => {
    try {
      return await orig(args);
    } catch (e) {
      showErr(`RPC FAILED: ${args?.method} ${JSON.stringify(args?.params)}`, e);
      throw e;
    }
  };
  provider.__logged = true;
}

export function useHinkal() {
  const { address, chainId, connector, status: accountStatus } = useAccount();
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Real disconnect: wipe everything
    if (accountStatus === 'disconnected') {
      clearHinkal();
      initializedFor = null;
      pendingInit = null;
      setStatus('idle');
      return;
    }

    // Not ready yet (connecting, reconnecting, no address, wrong chain): do nothing
    if (
      accountStatus !== 'connected' ||
      !connector ||
      !address ||
      !isAddress(address) ||
      Number(chainId) !== ACTIVE_CHAIN_ID
    ) {
      setStatus('idle');
      return;
    }

    const currentAddress: string = address;
    const key = `${currentAddress.toLowerCase()}:${Number(chainId)}`;

    // Already initialized for this account and chain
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
      pendingInit = attachLogger(connector)
        .catch(() => {
          // logging must never block init
        })
        .then(() => initHinkal(connector, wagmiConfig))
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
      .catch((e: unknown) => {
        showErr('Hinkal init failed', e);
        if (!cancelled) {
          setStatus('error');
          setError(e instanceof Error ? e.message : 'Could not initialise Hinkal');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accountStatus, address, chainId, connector]);

  return { status, error, session: getHinkal() };
}