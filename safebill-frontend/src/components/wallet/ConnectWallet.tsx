// src/components/wallet/ConnectWallet.tsx
import { useRef, useState } from 'react';
import {
  useAppKit,
  useAppKitAccount,
  useAppKitNetwork,
  useAppKitState,
} from '@reown/appkit/react';
import { useDisconnect } from 'wagmi';
import { Button } from '../ui/Button';
import { useHinkal } from '../../hooks/useHinkal';
import { ACTIVE_CHAIN_ID } from '../../lib/wagmi';

export function ConnectWallet() {
  const { open } = useAppKit();
  const { open: isModalOpen } = useAppKitState();
  const { address, isConnected, status } = useAppKitAccount();
  const { chainId } = useAppKitNetwork();
  const { status: hinkalStatus, requiresWalletConnect } = useHinkal();
  const { disconnectAsync } = useDisconnect();

  const tapLock = useRef(false);
  const [switchingWallet, setSwitchingWallet] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const isConnecting = status === 'connecting' || status === 'reconnecting';

  // Prevents double-taps from firing two pairing requests
  const safeOpen = (options?: Parameters<typeof open>[0]) => {
    if (tapLock.current || isModalOpen || isConnecting) return;
    tapLock.current = true;
    open(options);
    setTimeout(() => {
      tapLock.current = false;
    }, 1500);
  };

  const tryWalletConnect = async () => {
    if (tapLock.current || isModalOpen || isConnecting || switchingWallet) return;
    tapLock.current = true;
    setSwitchingWallet(true);
    setSwitchError(null);

    try {
      await disconnectAsync();
      open({ view: 'Connect' });
    } catch (error) {
      console.error('Could not switch to WalletConnect:', error);
      setSwitchError(
        error instanceof Error
          ? error.message
          : 'Could not disconnect this wallet. Please disconnect it and try again.',
      );
    } finally {
      setSwitchingWallet(false);
      setTimeout(() => {
        tapLock.current = false;
      }, 1500);
    }
  };

  if (!isConnected || !address) {
    return (
      <Button onClick={() => safeOpen()} disabled={isConnecting}>
        {isConnecting ? 'Connecting…' : 'Connect wallet'}
      </Button>
    );
  }

  if (Number(chainId) !== ACTIVE_CHAIN_ID) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button variant="ghost" onClick={() => safeOpen({ view: 'Networks' })}>
          Switch to Sepolia
        </Button>
        <span className="text-xs text-text-muted max-w-[240px] text-right">
          If Sepolia is missing, enable test networks in your wallet.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          onClick={() => safeOpen({ view: 'Account' })}
          className="font-mono text-xs"
        >
          {address.slice(0, 6)}…{address.slice(-4)}
        </Button>
        {hinkalStatus === 'initializing' && (
          <span className="text-xs text-text-muted">Preparing…</span>
        )}
      </div>
      {requiresWalletConnect && (
        <div className="flex flex-col items-end gap-1">
          <Button
            variant="ghost"
            onClick={tryWalletConnect}
            disabled={switchingWallet || isConnecting}
          >
            {switchingWallet ? 'Switching wallet…' : 'Try WalletConnect instead'}
          </Button>
          {switchError && (
            <span className="max-w-[240px] text-right text-xs text-danger" role="alert">
              {switchError}
            </span>
          )}
        </div>
      )}
    </div>
  );
}