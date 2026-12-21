
import { createAppKit } from '@reown/appkit/react';
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';
import { arcTestnet, bsc } from 'viem/chains';

const projectId = import.meta.env.VITE_WC_PROJECT_ID as string | undefined;

if (!projectId) {
  throw new Error(
    'VITE_WC_PROJECT_ID is missing. Get a free project ID at dashboard.reown.com.',
  );
}

const networks = [arcTestnet, bsc] as const;

export const wagmiAdapter = new WagmiAdapter({
  networks: [...networks],
  projectId,
});

export const wagmiConfig = wagmiAdapter.wagmiConfig;

createAppKit({
  adapters: [wagmiAdapter],
  networks: [...networks],
  defaultNetwork: bsc,
  projectId,
  metadata: {
    name: 'SafeBill',
    description: 'Private invoicing and receipts for freelancers.',
    url: window.location.origin,
    icons: [`${window.location.origin}/favicon.svg`],
  },
  features: {
    analytics: false,
    email: false,
    socials: false,
  },
  themeMode: 'dark',
  themeVariables: {
    '--w3m-accent': '#F0B90B',
  },
});

// Existing Arc defaults retained for Arc-specific functionality.
export const ACTIVE_CHAIN = arcTestnet;
export const ACTIVE_CHAIN_ID: number = 5042002;
export const ACTIVE_NETWORK_NAME = 'arc-testnet' as const;

export const BNB_CHAIN = bsc;
export const BNB_CHAIN_ID = 56;
export const BNB_NETWORK_NAME = 'bsc' as const;
