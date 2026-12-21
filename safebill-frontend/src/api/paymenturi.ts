
type SupportedCurrency = 'USDC' | 'USDT';

const ARC_TESTNET_CHAIN_ID = 5042002;

// Arc Testnet currently supports USDC only.
const TOKEN_ADDRESSES: Record<
  number,
  Record<SupportedCurrency, string | undefined>
> = {
  11155111: {
    USDC: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
    USDT: undefined,
  },
  56: {
    USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
    USDT: '0x55d398326f99059fF775485246999027B3197955',
  },
  [ARC_TESTNET_CHAIN_ID]: {
    USDC: '0x3600000000000000000000000000000000000000',
    USDT: undefined,
  },
};

const TOKEN_DECIMALS: Record<SupportedCurrency, number> = {
  USDC: 6,
  USDT: 18,
};

export const ACTIVE_CHAIN_ID = ARC_TESTNET_CHAIN_ID;

function expandScientificNotation(value: string): string {
  if (!/[eE]/.test(value)) return value;

  const [coefficient, exponentText] = value.toLowerCase().split('e');
  const exponent = Number(exponentText);

  if (!Number.isInteger(exponent)) {
    throw new Error('Invalid payment amount.');
  }

  const negative = coefficient.startsWith('-');
  const unsigned = negative ? coefficient.slice(1) : coefficient;
  const [whole, fraction = ''] = unsigned.split('.');
  const digits = whole + fraction;
  const decimalPosition = whole.length + exponent;

  let expanded: string;

  if (decimalPosition <= 0) {
    expanded = `0.${'0'.repeat(-decimalPosition)}${digits}`;
  } else if (decimalPosition >= digits.length) {
    expanded = `${digits}${'0'.repeat(decimalPosition - digits.length)}`;
  } else {
    expanded = `${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
  }

  return negative ? `-${expanded}` : expanded;
}

function toBaseUnits(amount: number | string, decimals: number): bigint {
  const amountString = expandScientificNotation(String(amount));

  if (!/^\d+(\.\d+)?$/.test(amountString)) {
    throw new Error('Invalid payment amount.');
  }

  const [whole, fraction = ''] = amountString.split('.');

  if (fraction.length > decimals) {
    throw new Error(
      `Amount supports a maximum of ${decimals} decimal places.`,
    );
  }

  const baseAmount =
    `${whole}${fraction.padEnd(decimals, '0')}`.replace(/^0+(?=\d)/, '');

  return BigInt(baseAmount);
}

export function buildPaymentUri(
  linkId: string,
  currency: SupportedCurrency,
  amount: number,
  chainId: number = ACTIVE_CHAIN_ID,
): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const token = TOKEN_ADDRESSES[chainId]?.[currency];

  if (!token) {
    throw new Error(
      `${currency} is not supported on this network.`,
    );
  }

  const decimals = TOKEN_DECIMALS[currency];
  const amountBase = toBaseUnits(amount, decimals);

  return `ethereum:${token}@${chainId}/transfer?address=${linkId}&uint256=${amountBase}`;
}

export function explorerAddressUrl(
  address: string,
  chainId: number = ACTIVE_CHAIN_ID,
): string {
  if (chainId === ARC_TESTNET_CHAIN_ID) {
    return `https://testnet.arcscan.app/address/${address}`;
  }

  return chainId === 56
    ? `https://bscscan.com/address/${address}`
    : `https://sepolia.etherscan.io/address/${address}`;
}

export function explorerTxUrl(
  txHash: string,
  chainId: number = ACTIVE_CHAIN_ID,
): string {
  if (chainId === ARC_TESTNET_CHAIN_ID) {
    return `https://testnet.arcscan.app/tx/${txHash}`;
  }

  return chainId === 56
    ? `https://bscscan.com/tx/${txHash}`
    : `https://sepolia.etherscan.io/tx/${txHash}`;
}
