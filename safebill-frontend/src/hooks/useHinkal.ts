
import { useAccount } from 'wagmi';
import { switchChain } from 'wagmi/actions';
import { useEffect, useState } from 'react';
import { isAddress } from 'viem';
import {
  initHinkal,
  getHinkal,
  clearHinkal,
  getBnbReceiveVaultDiagnostics,
} from '../lib/hinkal';
import {
  wagmiConfig,
  BNB_CHAIN_ID,
} from '../lib/wagmi';

type Status = 'idle' | 'initializing' | 'ready' | 'error';

let pendingInit: Promise<void> | null = null;
let initializedFor: string | null = null;

let diagnosticsFor: string | null = null;
let pendingDiagnostics: Promise<void> | null = null;

function runBnbDiagnostics(key: string) {
  if (diagnosticsFor === key || pendingDiagnostics) {
    return;
  }

  diagnosticsFor = key;

  pendingDiagnostics = getBnbReceiveVaultDiagnostics()
    .then((diagnostics) => {
      console.info('BNB Receive Vault Diagnostics:', diagnostics);
    })
    .catch((error: unknown) => {
      console.error('BNB Receive Vault Diagnostics failed:', error);
    })
    .finally(() => {
      pendingDiagnostics = null;
    });
}

function isInvalidAddressRpcError(error: unknown) {
  const seen = new Set<object>();
  let current = error;

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);

    const candidate = current as {
      message?: unknown;
      details?: unknown;
      shortMessage?: unknown;
      cause?: unknown;
    };

    const message = [
      candidate.message,
      candidate.details,
      candidate.shortMessage,
    ]
      .filter((part): part is string => typeof part === 'string')
      .join(' ');

    if (/must provide an Ethereum address/i.test(message)) {
      return true;
    }

    current = candidate.cause;
  }

  return false;
}

export function useHinkal() {
  const { address, chainId, connector, status: accountStatus } = useAccount();

  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [requiresWalletConnect, setRequiresWalletConnect] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (accountStatus === 'disconnected') {
      clearHinkal();
      initializedFor = null;
      pendingInit = null;
      diagnosticsFor = null;
      pendingDiagnostics = null;

      setStatus('idle');
      setError(null);
      setRequiresWalletConnect(false);
      return;
    }

    if (
      accountStatus !== 'connected' ||
      !connector ||
      !address ||
      !isAddress(address)
    ) {
      setStatus('idle');
      return;
    }

    const currentAddress = address;
    const key = `${currentAddress.toLowerCase()}:${BNB_CHAIN_ID}`;

    if (getHinkal() && initializedFor === key) {
      runBnbDiagnostics(key);
      setStatus('ready');
      return;
    }

    if (initializedFor && initializedFor !== key) {
      clearHinkal();
      initializedFor = null;
      diagnosticsFor = null;
    }

    if (!pendingInit) {
      pendingInit = (async () => {
        if (Number(chainId) !== BNB_CHAIN_ID) {
          await switchChain(wagmiConfig, {
            chainId: BNB_CHAIN_ID,
          });
        }

        await initHinkal(connector, wagmiConfig);
      })()
        .then(() => {
          initializedFor = key;
        })
        .finally(() => {
          pendingInit = null;
        });
    }

    setStatus('initializing');
    setError(null);
    setRequiresWalletConnect(false);

    pendingInit
      .then(() => {
        if (cancelled) return;

        runBnbDiagnostics(key);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        console.error('Hinkal init failed:', e);

        if (!cancelled) {
          setStatus('error');

          const isMetaMaskMobile =
            connector?.name === 'MetaMask' &&
            typeof navigator !== 'undefined' &&
            /MetaMaskMobile/i.test(navigator.userAgent);

          const shouldUseWalletConnect =
            isMetaMaskMobile && isInvalidAddressRpcError(e);

          setRequiresWalletConnect(shouldUseWalletConnect);

          setError(
            shouldUseWalletConnect
              ? 'MetaMask Mobile rejected the signing request. You can try connecting with WalletConnect instead.'
              : e instanceof Error
                ? e.message
                : 'Could not initialise Hinkal',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accountStatus, address, chainId, connector]);

  return {
    status,
    error,
    requiresWalletConnect,
    session: getHinkal(),
  };
}
