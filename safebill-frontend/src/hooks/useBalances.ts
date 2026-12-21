import { useEffect, useState } from 'react';
import { useBalance, useAccount } from 'wagmi';
import {
  ARC_USDC_ADDRESS,
  ARC_USDT_ADDRESS,
  getArcPrivateUsdcBalance,
} from '../lib/hinkal';
import { useHinkal } from './useHinkal';

export { ARC_USDC_ADDRESS, ARC_USDT_ADDRESS };

export interface BalanceState {
  value: number;
  loading: boolean;
  error: string | null;
}

const initialBalance: BalanceState = {
  value: 0,
  loading: false,
  error: null,
};

const unsupportedBalance: BalanceState = {
  value: 0,
  loading: false,
  error: 'USDT is not currently supported on Arc Testnet.',
};

export function useBalances() {
  const { address, isConnected } = useAccount();
  const { status: hinkalStatus } = useHinkal();
  const [refreshKey, setRefreshKey] = useState(0);

  const publicUsdcBalance = useBalance({
    address,
    token: ARC_USDC_ADDRESS,
    chainId: 5042002,
    query: { enabled: !!address },
  });

  const [privateUsdc, setPrivateUsdc] =
    useState<BalanceState>(initialBalance);

  useEffect(() => {
    if (!isConnected || !address || hinkalStatus !== 'ready') {
      setPrivateUsdc(initialBalance);
      return;
    }

    let cancelled = false;

    setPrivateUsdc({
      value: 0,
      loading: true,
      error: null,
    });

    const fetchBalance = async () => {
      try {
        const result = await getArcPrivateUsdcBalance();

        if (cancelled) return;

        setPrivateUsdc({
          value: result.balance,
          loading: false,
          error: null,
        });
      } catch (error) {
        if (cancelled) return;

        console.error(
          '[useBalances] Private USDC balance error:',
          error,
        );

        setPrivateUsdc({
          value: 0,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not fetch private USDC balance',
        });
      }
    };

    void fetchBalance();

    return () => {
      cancelled = true;
    };
  }, [isConnected, address, hinkalStatus, refreshKey]);

  const publicUsdcValue = publicUsdcBalance.data
    ? Number(publicUsdcBalance.data.value) /
      10 ** publicUsdcBalance.data.decimals
    : 0;

  return {
    public: {
      value: publicUsdcValue,
      loading: publicUsdcBalance.isLoading,
      error: publicUsdcBalance.isError
        ? 'Could not fetch public USDC balance'
        : null,
    } as BalanceState,

    private: privateUsdc,

    // Temporary compatibility properties.
    // These will be removed when the balance UI is updated.
    publicUsdt: unsupportedBalance,
    privateUsdt: unsupportedBalance,

    refetch: () => {
      void publicUsdcBalance.refetch();
      setRefreshKey((key) => key + 1);
    },
  };
}