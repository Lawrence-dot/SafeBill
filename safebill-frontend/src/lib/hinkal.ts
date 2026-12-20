import { prepareWagmiHinkal } from '@hinkal/common/providers/prepareWagmiHinkal';
import type { Connector, Config } from 'wagmi';
import { ACTIVE_NETWORK_NAME } from './wagmi';

const hinkalConfig = {
  // HinkalConfig.defaultNetwork takes a chain name ('sepolia' | 'mainnet' | ...),
  // unlike createReceiveAddress which takes a ReceiveVaultNetwork enum.
  defaultNetwork: ACTIVE_NETWORK_NAME,
  generateProofRemotely: true,
  disableCaching: false,
};

export type HinkalSession = Awaited<ReturnType<typeof prepareWagmiHinkal>>;

let cached: HinkalSession | null = null;
let pending: Promise<HinkalSession> | null = null;

export async function initHinkal(
  connector: Connector,
  wagmiConfig: Config,
): Promise<HinkalSession> {
  if (cached) return cached;
  if (pending) return pending;

  pending = prepareWagmiHinkal(connector, wagmiConfig, hinkalConfig)
    .then((session) => {
      cached = session;
      pending = null;
      return session;
    })
    .catch((err) => {
      pending = null;
      throw err;
    });

  return pending;
}

export const getHinkal = () => cached;

export const clearHinkal = () => {
  cached = null;
  pending = null;
};