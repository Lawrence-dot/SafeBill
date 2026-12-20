// Known stablecoin contracts. Extend on Day 6 when you switch to BSC mainnet.
const TOKEN_ADDRESSES: Record<number, Record<'USDC' | 'USDT', string | undefined>> = {
  11155111: { // Sepolia
    USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    USDT: undefined, // Circle doesn't deploy test USDT on Sepolia
  },
  56: { // BNB Smart Chain mainnet
    USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
    USDT: '0x55d398326f99059fF775485246999027B3197955',
  },
};

export const ACTIVE_CHAIN_ID = 11155111; // Sepolia during development

export function buildPaymentUri(
  linkId: string,
  currency: 'USDC' | 'USDT',
  amount: number,
  chainId: number = ACTIVE_CHAIN_ID,
): string {
  const token = TOKEN_ADDRESSES[chainId]?.[currency];
  if (!token) {
    // No known contract for this combo — fall back to plain address QR.
    return `ethereum:${linkId}@${chainId}`;
  }
  // USDC/USDT both have 6 decimals
  const amountBase = BigInt(Math.round(amount * 1e6));
  return `ethereum:${token}@${chainId}/transfer?address=${linkId}&uint256=${amountBase}`;
}

export function explorerAddressUrl(address: string, chainId: number = ACTIVE_CHAIN_ID): string {
  return chainId === 56
    ? `https://bscscan.com/address/${address}`
    : `https://sepolia.etherscan.io/address/${address}`;
}

export function explorerTxUrl(txHash: string, chainId: number = ACTIVE_CHAIN_ID): string {
  return chainId === 56
    ? `https://bscscan.com/tx/${txHash}`
    : `https://sepolia.etherscan.io/tx/${txHash}`;
}