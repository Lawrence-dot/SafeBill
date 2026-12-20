// src/components/wallet/ConnectWallet.tsx
import { useAppKit, useAppKitAccount, useAppKitNetwork } from '@reown/appkit/react';
import { Button } from '../ui/Button';
import { useHinkal } from '../../hooks/useHinkal';
import { ACTIVE_CHAIN } from '../../lib/wagmi';

export function ConnectWallet() {
  const { open } = useAppKit();
  const { address, isConnected } = useAppKitAccount();
  const { chainId } = useAppKitNetwork();
  const { status: hinkalStatus } = useHinkal();

  if (!isConnected || !address) {
    return (
      <Button onClick={() => open()}>
        Connect wallet
      </Button>
    );
  }

  // chainId is numeric — ACTIVE_CHAIN.id is 11155111 (Sepolia)
  if (chainId !== ACTIVE_CHAIN.id) {
    return (
      <Button variant="ghost" onClick={() => open({ view: 'Networks' })}>
        Switch network
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="ghost"
        onClick={() => open({ view: 'Account' })}
        className="font-mono text-xs"
      >
        {address.slice(0, 6)}…{address.slice(-4)}
      </Button>
      {hinkalStatus === 'initializing' && (
        <span className="text-xs text-text-muted">Preparing…</span>
      )}
    </div>
  );
}