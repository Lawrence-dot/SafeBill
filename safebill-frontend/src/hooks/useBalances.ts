import { useEffect, useState } from 'react';
import { useBalance, useAccount } from 'wagmi';
import { sepolia } from 'wagmi/chains';
import { getHinkal } from '../lib/hinkal';
import { useHinkal } from './useHinkal';

export const SEPOLIA_USDC_ADDRESS =
  '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' as const;

export interface BalanceState {
  value: number;
  loading: boolean;
  error: string | null;
}

export function useBalances() {
  const { address, isConnected } = useAccount();
  const { status: hinkalStatus } = useHinkal();
  const [refreshKey, setRefreshKey] = useState(0);

  const publicBalance = useBalance({
    address,
    token: SEPOLIA_USDC_ADDRESS,
    chainId: sepolia.id,
    query: { enabled: !!address },
  });

  const publicValue = publicBalance.data
    ? Number(publicBalance.data.value) / Math.pow(10, publicBalance.data.decimals)
    : 0;

  const [privateBalance, setPrivateBalance] = useState<BalanceState>({
    value: 0,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!isConnected || !address) return;
    if (hinkalStatus !== 'ready') return;

    const hinkal = getHinkal();
    if (!hinkal) {
      setPrivateBalance({ value: 0, loading: false, error: 'Hinkal session not ready' });
      return;
    }

    if (typeof hinkal.getTotalBalance !== 'function') {
      setPrivateBalance({
        value: 0,
        loading: false,
        error: 'Hinkal SDK does not expose getTotalBalance',
      });
      return;
    }

    let cancelled = false;
    setPrivateBalance({ value: 0, loading: true, error: null });

    (async () => {
      try {
        const balances = await hinkal.getTotalBalance(sepolia.id, true, true);
        if (cancelled) return;

        console.debug('[useBalances] getTotalBalance raw:', balances);

        const usdc = extractUsdc(balances);
        setPrivateBalance({ value: usdc, loading: false, error: null });
      } catch (e) {
        console.error('[useBalances] getTotalBalance error:', e);
        if (cancelled) return;
        setPrivateBalance({
          value: 0,
          loading: false,
          error: e instanceof Error ? e.message : 'Could not fetch private balance',
        });
      }
    })();

    return () => { cancelled = true; };
  }, [isConnected, address, hinkalStatus, refreshKey]);

  return {
    public: {
      value: publicValue,
      loading: publicBalance.isLoading,
      error: publicBalance.isError ? 'Could not fetch public balance' : null,
    } as BalanceState,
    private: privateBalance,
    refetch: () => {
      publicBalance.refetch();
      setRefreshKey((k) => k + 1);
    },
  };
}

// ── Response parsing ─────────────────────────────────────────────────────
// Hinkal's getTotalBalance can return several shapes depending on SDK
// version and config. This handles them all.

function extractUsdc(raw: any): number {
  if (!raw) return 0;

  const usdcAddress = SEPOLIA_USDC_ADDRESS.toLowerCase();

  // getTotalBalance returns TokenBalance[] — an array, not a map
  const entries: any[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && 'balances' in raw && Array.isArray(raw.balances)
      ? raw.balances
      : Object.values(raw);

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;

    const addr = String(
      entry?.erc20Address ?? entry?.token?.address ?? entry?.address ?? '',
    ).toLowerCase();

    const sym = String(
      entry?.token?.symbol ?? entry?.symbol ?? '',
    ).toUpperCase();

    if (addr === usdcAddress || sym === 'USDC') {
      return parseBalance(entry?.balance ?? entry?.amount ?? 0);
    }
  }

  return 0;
}

function parseBalance(raw: any): number {
  if (raw === null || raw === undefined) return 0;

  let str: string;
  if (typeof raw === 'bigint') {
    str = raw.toString();
  } else if (typeof raw === 'object' && 'toString' in raw) {
    str = (raw as { toString(): string }).toString();
  } else {
    str = String(raw);
  }

  const num = Number(str);
  if (!Number.isFinite(num)) return 0;
  return num / 1e6; // USDC has 6 decimals
}