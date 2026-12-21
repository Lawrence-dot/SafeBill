// src/components/wallet/ConnectWallet.tsx
import { useRef, useState } from 'react';
import {
  useAppKit,
  useAppKitAccount,
  useAppKitState,
} from '@reown/appkit/react';
import { useAccount, useDisconnect, useSwitchChain } from 'wagmi';
import { Button } from '../ui/Button';
import { useHinkal } from '../../hooks/useHinkal';
import { ACTIVE_CHAIN_ID } from '../../lib/wagmi';

export function ConnectWallet() {
  const { open } = useAppKit();
  const { open: isModalOpen } = useAppKitState();
  const { address, isConnected, status } = useAppKitAccount();
  const { chainId } = useAccount();
  const { status: hinkalStatus, requiresWalletConnect } = useHinkal();
  const { disconnectAsync } = useDisconnect();
  const { switchChainAsync, isPending: switchingNetwork } = useSwitchChain();

  const tapLock = useRef(false);
  const [switchingWallet, setSwitchingWallet] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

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

  const switchToSepolia = async () => {
    if (tapLock.current || isConnecting || switchingNetwork) return;
    tapLock.current = true;
    setNetworkError(null);
    try {
      await switchChainAsync({ chainId: ACTIVE_CHAIN_ID });
    } catch (error) {
      console.error('Could not add or switch to Sepolia:', error);
      setNetworkError(
        error instanceof Error
          ? error.message
          : 'Approve adding Sepolia in your wallet, or add the Sepolia network manually.',
      );
    } finally {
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
        <Button
          variant="ghost"
          onClick={switchToSepolia}
          disabled={switchingNetwork || isConnecting}
        >
          {switchingNetwork ? 'Waiting for wallet…' : 'Add or switch to Sepolia'}
        </Button>
        <span className="max-w-[240px] text-right text-xs text-text-muted">
          Your wallet will ask permission to add Sepolia and switch networks.
        </span>
        {networkError && (
          <span className="max-w-[240px] text-right text-xs text-danger" role="alert">
            {networkError}
          </span>
        )}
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