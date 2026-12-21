import { useState } from 'react';
import { useHinkal } from '../hooks/useHinkal';
import { getArcPrivateUsdcBalance } from '../lib/hinkal';

export default function PrivateBalanceTest() {
  const { status } = useHinkal();
  const [balance, setBalance] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const checkBalance = async () => {
    try {
      setLoading(true);

      const result = await getArcPrivateUsdcBalance();

      setBalance(result.balance.toFixed(6));

      console.log('Arc private USDC balance:', result);
    } catch (error) {
      console.error('Private balance check failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={checkBalance}
        disabled={status !== 'ready' || loading}
      >
        {loading ? 'Checking...' : 'Check Private USDC Balance'}
      </button>

      {balance !== null && <p>Private USDC: {balance}</p>}
    </div>
  );
}