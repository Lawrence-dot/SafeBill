import { useAccount } from 'wagmi';
import { useEffect, useState } from 'react';
import { initHinkal, getHinkal, clearHinkal } from '../lib/hinkal';
import { wagmiConfig } from '../lib/wagmi';

type Status = 'idle' | 'initializing' | 'ready' | 'error';

export function useHinkal() {
  const { isConnected, connector } = useAccount();
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConnected || !connector) {
      clearHinkal();
      setStatus('idle');
      return;
    }
    if (getHinkal()) { setStatus('ready'); return; }

    setStatus('initializing');
    initHinkal(connector, wagmiConfig)
      .then(() => setStatus('ready'))
      .catch((e) => {
        setStatus('error');
        setError(e?.message ?? 'Could not initialise Hinkal');
      });
  }, [isConnected, connector]);

  return { status, error, session: getHinkal() };
}