
import { prepareWagmiHinkal } from '@hinkal/common/providers/prepareWagmiHinkal';
import { getAccount } from 'wagmi/actions';
import { isAddress } from 'viem';
import type { Connector, Config } from 'wagmi';
import { ACTIVE_NETWORK_NAME } from './wagmi';

const hinkalConfig = {
  defaultNetwork: ACTIVE_NETWORK_NAME,
  generateProofRemotely: true,
  disableCaching: false,
};

export type HinkalSession = Awaited<ReturnType<typeof prepareWagmiHinkal>>;

let cached: HinkalSession | null = null;
let pending: Promise<HinkalSession> | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Wait until the connector AND wagmi's state both expose a valid account
async function waitForAccount(connector: Connector, config: Config) {
  for (let i = 0; i < 15; i++) {
    try {
      const accounts = await connector.getAccounts();
      const current = getAccount(config);

      if (
        accounts.length > 0 &&
        isAddress(accounts[0]) &&
        current.address &&
        isAddress(current.address) &&
        current.connector?.uid === connector.uid
      ) {
        return;
      }
    } catch {
      // Provider not ready yet, retry
    }

    await sleep(400);
  }

  throw new Error('Wallet connected but returned no account. Reconnect and try again.');
}

export async function initHinkal(
  connector: Connector,
  wagmiConfig: Config,
): Promise<HinkalSession> {
  if (cached) return cached;
  if (pending) return pending;

  pending = (async () => {
    await waitForAccount(connector, wagmiConfig);

    try {
      const session = await prepareWagmiHinkal(
        connector,
        wagmiConfig,
        hinkalConfig,
      );

      cached = session;
      return session;
    } catch (err) {
      console.error('prepareWagmiHinkal failed:', err);
      throw err;
    }
  })().finally(() => {
    pending = null;
  });

  return pending;
}

export const getHinkal = () => cached;

export const clearHinkal = () => {
  cached = null;
  pending = null;
};

export async function getArcPrivateUsdcBalance() {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  const chainId = 5042002;
  const usdcAddress = '0x3600000000000000000000000000000000000000';

  const balances = await hinkal.getTotalBalances(
    [chainId],
    true,
    true,
  );

  const chainBalances = balances.get(chainId) ?? [];

  const usdc = chainBalances.find(
    (token) =>
      token.erc20Address.toLowerCase() === usdcAddress.toLowerCase(),
  );

  return {
    chainId,
    tokenAddress: usdcAddress,
    balanceRaw: usdc?.balance ?? 0n,
    balance: Number(usdc?.balance ?? 0n) / 1_000_000,
  };
}


export async function getArcStuckBalances() {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  const balances = await hinkal.getStuckShieldedBalances(
    [5042002],
    true,
    true,
  );

  return balances.get(5042002) ?? [];
}