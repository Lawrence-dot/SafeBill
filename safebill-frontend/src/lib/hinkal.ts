
import { prepareWagmiHinkal } from '@hinkal/common/providers/prepareWagmiHinkal';
import { getAccount, readContract } from 'wagmi/actions';
import { isAddress } from 'viem';
import type { Connector, Config } from 'wagmi';
import {
  BNB_NETWORK_NAME,
  BNB_CHAIN_ID,
  wagmiConfig,
} from './wagmi';
import { ExternalActionId } from '@hinkal/common';
import type { FeeStructure } from '@hinkal/common';

const hinkalConfig = {
  defaultNetwork: BNB_NETWORK_NAME,
  generateProofRemotely: true,
  disableCaching: false,
};

export const ARC_CHAIN_ID = 5042002;

export const ARC_USDC_ADDRESS =
  '0x3600000000000000000000000000000000000000' as const;

// Retained for compatibility with existing frontend imports.
// USDT is not enabled on Arc Testnet.
export const ARC_USDT_ADDRESS =
  '0x175cdb1d338945f0d851a741ccf787d343e57952' as const;

export const BNB_USDT_ADDRESS =
  '0x55d398326f99059fF775485246999027B3197955' as const;

export const BNB_USDT_DECIMALS = 18;

const ERC20_BALANCE_ABI = [
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const;

export type SupportedCurrency = 'USDC' | 'USDT';

const TOKEN_CONFIG = {
  USDC: {
    address: ARC_USDC_ADDRESS,
    decimals: 6,
  },
} as const;

function getTokenConfig(currency: SupportedCurrency) {
  if (currency !== 'USDC') {
    throw new Error(
      `${currency} is not currently supported on Arc Testnet. Only USDC is available.`,
    );
  }

  return TOKEN_CONFIG.USDC;
}

export type HinkalSession = Awaited<
  ReturnType<typeof prepareWagmiHinkal>
>;

let cached: HinkalSession | null = null;
let pending: Promise<HinkalSession> | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForAccount(connector: Connector, config: Config) {
  for (let i = 0; i < 15; i++) {
    try {
      const accounts = await connector.getAccounts();
      const current = getAccount(config);

      if (
        accounts.length > 0 &&
        isAddress(accounts[0]) &&
        current.address &&
        isAddress(current.address) &&
        current.connector?.uid === connector.uid
      ) {
        return;
      }
    } catch {
      // Provider not ready yet
    }

    await sleep(400);
  }

  throw new Error(
    'Wallet connected but returned no account. Reconnect and try again.',
  );
}

export async function initHinkal(
  connector: Connector,
  wagmiConfig: Config,
): Promise<HinkalSession> {
  if (cached) return cached;
  if (pending) return pending;

  pending = (async () => {
    await waitForAccount(connector, wagmiConfig);

    try {
      const session = await prepareWagmiHinkal(
        connector,
        wagmiConfig,
        hinkalConfig,
      );

      cached = session;
      return session;
    } catch (err) {
      console.error('prepareWagmiHinkal failed:', err);
      throw err;
    }
  })().finally(() => {
    pending = null;
  });

  return pending;
}

export const getHinkal = () => cached;

export const clearHinkal = () => {
  cached = null;
  pending = null;
};

export async function getArcPrivateBalance(currency: SupportedCurrency) {
  const token = getTokenConfig(currency);
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  const balances = await hinkal.getTotalBalances(
    [ARC_CHAIN_ID],
    true,
    true,
  );

  const chainBalances = balances.get(ARC_CHAIN_ID) ?? [];

  const tokenBalance = chainBalances.find(
    (item) =>
      item.erc20Address.toLowerCase() === token.address.toLowerCase(),
  );

  const balanceRaw = tokenBalance?.balance ?? 0n;

  return {
    chainId: ARC_CHAIN_ID,
    currency,
    tokenAddress: token.address,
    decimals: token.decimals,
    balanceRaw,
    balance: Number(balanceRaw) / 10 ** token.decimals,
  };
}

export function getArcPrivateUsdcBalance() {
  return getArcPrivateBalance('USDC');
}

export function getArcPrivateUsdtBalance() {
  return getArcPrivateBalance('USDT');
}

export async function getBnbPrivateUsdtBalance() {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  const balances = await hinkal.getTotalBalances(
    [BNB_CHAIN_ID],
    true,
    true,
  );

  const chainBalances = balances.get(BNB_CHAIN_ID) ?? [];

  const tokenBalance = chainBalances.find(
    (item) =>
      item.erc20Address.toLowerCase() ===
      BNB_USDT_ADDRESS.toLowerCase(),
  );

  const balanceRaw = tokenBalance?.balance ?? 0n;

  return {
    chainId: BNB_CHAIN_ID,
    currency: 'USDT' as const,
    tokenAddress: BNB_USDT_ADDRESS,
    decimals: BNB_USDT_DECIMALS,
    balanceRaw,
    balance: Number(balanceRaw) / 10 ** BNB_USDT_DECIMALS,
  };
}

const FEE_DENOMINATOR = 10_000n;

export interface WithdrawalFeePreview {
  currency: SupportedCurrency;
  tokenAddress: string;
  grossAmount: bigint;
  netAmount: bigint;
  feeAmount: bigint;
  feeStructure: FeeStructure;
}

function ceilDiv(a: bigint, b: bigint): bigint {
  return a === 0n ? 0n : (a + b - 1n) / b;
}

function calculateVariableGrossUp(amount: bigint, rate: bigint): bigint {
  if (amount <= 0n || rate <= 0n) return 0n;

  if (rate >= FEE_DENOMINATOR) {
    throw new Error('Invalid Hinkal variable fee rate.');
  }

  return ceilDiv(
    amount * rate,
    FEE_DENOMINATOR - rate,
  );
}

export function parseTokenAmount(
  value: string,
  currency: SupportedCurrency,
): bigint {
  const decimals = getTokenConfig(currency).decimals;
  const pattern = new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`);

  if (!pattern.test(value)) {
    throw new Error(
      `Enter a valid ${currency} amount (up to ${decimals} decimal places).`,
    );
  }

  const [whole, fraction = ''] = value.split('.');

  return (
    BigInt(whole) * 10n ** BigInt(decimals) +
    BigInt(fraction.padEnd(decimals, '0'))
  );
}

export function formatTokenAmount(
  value: bigint,
  currency: SupportedCurrency,
): string {
  const decimals = getTokenConfig(currency).decimals;
  const divisor = 10n ** BigInt(decimals);

  const whole = value / divisor;
  const fraction = (value % divisor)
    .toString()
    .padStart(decimals, '0');

  return `${whole}.${fraction}`;
}

export function parseUsdcAmount(value: string): bigint {
  return parseTokenAmount(value, 'USDC');
}

export function formatUsdcAmount(value: bigint): string {
  return formatTokenAmount(value, 'USDC');
}

export async function getArcWithdrawalFeePreview(
  grossAmount: bigint,
  currency: SupportedCurrency = 'USDC',
): Promise<WithdrawalFeePreview> {
  const token = getTokenConfig(currency);
  const hinkal = getHinkal();

  if (!hinkal) throw new Error('Hinkal is not initialized.');

  if (grossAmount <= 0n) {
    throw new Error('Enter an amount greater than zero.');
  }

  const tokenAddress = token.address;

  const feeStructure = await hinkal.getFeeStructure(
    ARC_CHAIN_ID,
    tokenAddress,
    [tokenAddress],
    ExternalActionId.Transact,
  );

  if (
    feeStructure.feeToken.toLowerCase() !== tokenAddress.toLowerCase()
  ) {
    throw new Error(
      `Hinkal returned an unexpected ${currency} withdrawal fee token.`,
    );
  }

  if (feeStructure.flatFee >= grossAmount) {
    throw new Error(
      'The withdrawal amount is too small to cover the network fee.',
    );
  }

  let low = 0n;
  let high = grossAmount - feeStructure.flatFee;

  while (low < high) {
    const mid = (low + high + 1n) / 2n;

    const totalDebit =
      mid +
      calculateVariableGrossUp(mid, feeStructure.variableRate) +
      feeStructure.flatFee;

    if (totalDebit <= grossAmount) {
      low = mid;
    } else {
      high = mid - 1n;
    }
  }

  if (low <= 0n) {
    throw new Error('The withdrawal amount is too small after fees.');
  }

  const variableFee = calculateVariableGrossUp(
    low,
    feeStructure.variableRate,
  );

  const feeAmount = feeStructure.flatFee + variableFee;

  return {
    currency,
    tokenAddress,
    grossAmount,
    netAmount: low,
    feeAmount,
    feeStructure,
  };
}

export async function getBnbWithdrawalFeePreview(
  grossAmount: bigint,
): Promise<WithdrawalFeePreview> {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  if (grossAmount <= 0n) {
    throw new Error('Enter an amount greater than zero.');
  }

  const tokenAddress = BNB_USDT_ADDRESS;

  const feeStructure = await hinkal.getFeeStructure(
    BNB_CHAIN_ID,
    tokenAddress,
    [tokenAddress],
    ExternalActionId.Transact,
  );

  if (feeStructure.feeToken.toLowerCase() !== tokenAddress.toLowerCase()) {
    throw new Error(
      'Hinkal returned an unexpected USDT withdrawal fee token.',
    );
  }

  if (feeStructure.flatFee >= grossAmount) {
    throw new Error(
      'The withdrawal amount is too small to cover the network fee.',
    );
  }

  let low = 0n;
  let high = grossAmount - feeStructure.flatFee;

  while (low < high) {
    const mid = (low + high + 1n) / 2n;

    const totalDebit =
      mid +
      calculateVariableGrossUp(mid, feeStructure.variableRate) +
      feeStructure.flatFee;

    if (totalDebit <= grossAmount) {
      low = mid;
    } else {
      high = mid - 1n;
    }
  }

  if (low <= 0n) {
    throw new Error('The withdrawal amount is too small after fees.');
  }

  const variableFee = calculateVariableGrossUp(
    low,
    feeStructure.variableRate,
  );

  return {
    currency: 'USDT',
    tokenAddress,
    grossAmount,
    netAmount: low,
    feeAmount: feeStructure.flatFee + variableFee,
    feeStructure,
  };
}

export async function withdrawArcPrivateToken(
  recipientAddress: string,
  preview: WithdrawalFeePreview,
): Promise<string> {
  const token = getTokenConfig(preview.currency);
  const hinkal = getHinkal();

  if (!hinkal) throw new Error('Hinkal is not initialized.');

  if (!isAddress(recipientAddress)) {
    throw new Error('Enter a valid recipient wallet address.');
  }

  if (
    token.address.toLowerCase() !== preview.tokenAddress.toLowerCase()
  ) {
    throw new Error('Invalid withdrawal token configuration.');
  }

  const balance = await getArcPrivateBalance(preview.currency);

  const totalDebit =
    preview.netAmount +
    calculateVariableGrossUp(
      preview.netAmount,
      preview.feeStructure.variableRate,
    ) +
    preview.feeStructure.flatFee;

  if (totalDebit > preview.grossAmount) {
    throw new Error(
      'The withdrawal fee has changed. Please refresh the estimate.',
    );
  }

  if (balance.balanceRaw < preview.grossAmount) {
    throw new Error(`Insufficient private ${preview.currency} balance.`);
  }

  const result = await hinkal.withdraw(
    ARC_CHAIN_ID,
    [token.address],
    [-preview.netAmount],
    recipientAddress,
    false,
    token.address,
    preview.feeStructure,
  );

  if (typeof result === 'string') return result;

  const receipt = await result.wait();

  if (!receipt || receipt.status !== 1) {
    throw new Error('The withdrawal transaction failed.');
  }

  return receipt.hash;
}

export async function withdrawBnbPrivateUsdt(
  recipientAddress: string,
  preview: WithdrawalFeePreview,
): Promise<string> {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  if (!isAddress(recipientAddress)) {
    throw new Error('Enter a valid recipient wallet address.');
  }

  if (
    preview.currency !== 'USDT' ||
    preview.tokenAddress.toLowerCase() !== BNB_USDT_ADDRESS.toLowerCase()
  ) {
    throw new Error('Invalid BNB USDT withdrawal preview.');
  }

  const balance = await getBnbPrivateUsdtBalance();

  const totalDebit =
    preview.netAmount +
    calculateVariableGrossUp(
      preview.netAmount,
      preview.feeStructure.variableRate,
    ) +
    preview.feeStructure.flatFee;

  if (totalDebit > preview.grossAmount) {
    throw new Error(
      'The withdrawal fee has changed. Please refresh the estimate.',
    );
  }

  if (balance.balanceRaw < preview.grossAmount) {
    throw new Error('Insufficient private USDT balance on BNB Chain.');
  }

  const result = await hinkal.withdraw(
    BNB_CHAIN_ID,
    [BNB_USDT_ADDRESS],
    [-preview.netAmount],
    recipientAddress,
    false,
    BNB_USDT_ADDRESS,
    preview.feeStructure,
  );

  if (typeof result === 'string') {
    return result;
  }

  const receipt = await result.wait();

  if (!receipt || receipt.status !== 1) {
    throw new Error('The BNB USDT withdrawal transaction failed.');
  }

  return receipt.hash;
}

export function withdrawArcPrivateUsdc(
  recipientAddress: string,
  preview: WithdrawalFeePreview,
): Promise<string> {
  if (preview.currency !== 'USDC') {
    throw new Error('This withdrawal preview is not for USDC.');
  }

  return withdrawArcPrivateToken(recipientAddress, preview);
}

export function withdrawArcPrivateUsdt(
  recipientAddress: string,
  preview: WithdrawalFeePreview,
): Promise<string> {
  if (preview.currency !== 'USDT') {
    throw new Error('This withdrawal preview is not for USDT.');
  }

  return withdrawArcPrivateToken(recipientAddress, preview);
}

export async function getBnbReceiveVaultDiagnostics() {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  const supported = hinkal.isReceiveVaultSupported(BNB_CHAIN_ID);
  const account = await hinkal.getReceiveVaultAccount();

  const isBnbEvmRecord = (record: (typeof account.entries)[number]) =>
    record.network === 'evm' &&
    (!record.chainIds || record.chainIds.includes(BNB_CHAIN_ID));

  const bnbEntries = account.entries.filter(isBnbEvmRecord);

  const bnbBlockedFunds = account.blockedFunds
    .filter(
      (fund) =>
        fund.chainId === BNB_CHAIN_ID &&
        isBnbEvmRecord(fund.record),
    )
    .map((fund) => ({
      record: fund.record,
      chainId: fund.chainId,
      tokenAddress: fund.erc20Address,
      amount: fund.amount.toString(),
      reason: fund.reason,
    }));

  const vaultBalances = await Promise.all(
    bnbEntries.map(async (entry) => {
      const balance = await readContract(wagmiConfig, {
        address: BNB_USDT_ADDRESS,
        abi: ERC20_BALANCE_ABI,
        functionName: 'balanceOf',
        args: [entry.vaultAddress as `0x${string}`],
        chainId: BNB_CHAIN_ID,
      });

      return {
        vaultAddress: entry.vaultAddress,
        usdtBalanceRaw: balance.toString(),
        usdtBalance:
          Number(balance) / 10 ** BNB_USDT_DECIMALS,
      };
    }),
  );

  return {
    chainId: BNB_CHAIN_ID,
    supported,
    entries: bnbEntries,
    vaultBalances,
    blockedFunds: bnbBlockedFunds,
    totalEntries: bnbEntries.length,
    totalBlockedFunds: bnbBlockedFunds.length,
  };
}

export async function getArcStuckBalances() {
  const hinkal = getHinkal();

  if (!hinkal) {
    throw new Error('Hinkal is not initialized.');
  }

  const balances = await hinkal.getStuckShieldedBalances(
    [ARC_CHAIN_ID],
    true,
    true,
  );

  return balances.get(ARC_CHAIN_ID) ?? [];
}
