import { useAccount } from 'wagmi';
import { useEffect, useState } from 'react';
import { isAddress } from 'viem';
import { initHinkal, getHinkal, clearHinkal } from '../lib/hinkal';
import { wagmiConfig, ACTIVE_CHAIN_ID } from '../lib/wagmi';
import { showErr, runSignTests } from '../lib/debug';

type Status = 'idle' | 'initializing' | 'ready' | 'error';

// Shared across every component that calls useHinkal(), so only one init runs at a time
let pendingInit: Promise<void> | null = null;
let initializedFor: string | null = null;
let signTestsRan = false;

async function attachLogger(connector: any) {
  const provider: any = await connector.getProvider();
  if (!provider || provider.__logged) return;
  const orig = provider.request.bind(provider);

  try {
    let accounts: unknown = 'n/a';
    try {
      accounts = await provider.request({ method: 'eth_accounts' });
    } catch (e: any) {
      accounts = 'ERR ' + (e?.message ?? e);
    }
    showErr(
      'PROVIDER INFO',
      new Error(
        JSON.stringify(
          {
            connectorId: connector.id,
            connectorName: connector.name,
            hasSession: !!provider.session,
            isWalletConnect: !!provider.isWalletConnect,
            isMetaMask: !!provider.isMetaMask,
            userAgent: navigator.userAgent,
            accounts,
          },
          null,
          1,
        ),
      ),
    );
  } catch {}

  provider.request = async (args: any) => {
    if (args?.method === 'personal_sign' && Array.isArray(args.params)) {
      const [msg, addr] = args.params as [string, string];
      const attempts: unknown[][] = [
        args.params,
        [msg, String(addr).toLowerCase()],
        [String(addr).toLowerCase(), msg],
      ];

      let lastErr: unknown;
      for (let i = 0; i < attempts.length; i++) {
        try {
          return await orig({ ...args, params: attempts[i] });
        } catch (e: any) {
          lastErr = e;
          const invalidParams =
            e?.code === -32602 || /must provide an Ethereum address/i.test(e?.message ?? '');
          if (!invalidParams) throw e;
          showErr(
            `personal_sign attempt ${i + 1} rejected (strict address valid: ${isAddress(addr)})`,
            e,
          );
        }
      }
      throw lastErr;
    }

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
        .then(async () => {
          if (signTestsRan) return;
          signTestsRan = true;
          await runSignTests(connector, currentAddress);
        })
        .catch(() => {
          // tests must never block init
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