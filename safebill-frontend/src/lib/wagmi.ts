
import { createAppKit } from '@reown/appkit/react';
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';
import { binanceSmartChain, sepolia } from '@reown/appkit/networks';

const projectId = import.meta.env.VITE_WC_PROJECT_ID as string | undefined;

if (!projectId) {
  throw new Error(
    'VITE_WC_PROJECT_ID is missing. Get a free project ID at dashboard.reown.com.',
  );
}

const networks = [sepolia, binanceSmartChain] as const;

export const wagmiAdapter = new WagmiAdapter({
  networks: [...networks],
  projectId,
});

export const wagmiConfig = wagmiAdapter.wagmiConfig;

createAppKit({
  adapters: [wagmiAdapter],
  networks: [...networks],
  defaultNetwork: sepolia,
  projectId,
  metadata: {
    name: 'SafeBill',
    description: 'Private invoicing and receipts on BNB Chain',
    url: window.location.origin,
    icons: [`${window.location.origin}/favicon.ico`],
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

// Sepolia is the active development network.
export const ACTIVE_CHAIN = sepolia;
export const ACTIVE_NETWORK_NAME = 'sepolia' as const;
