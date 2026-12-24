
import { useState } from 'react';
import { useAccount } from 'wagmi';
import { Link } from 'react-router-dom';
import { useBalances } from '../../hooks/useBalances';
import {
  formatUsdcAmount,
  getArcWithdrawalFeePreview,
  getBnbWithdrawalFeePreview,
  parseUsdcAmount,
  withdrawArcPrivateUsdc,
  withdrawBnbPrivateUsdt,
  type WithdrawalFeePreview,
} from '../../lib/hinkal';
import { transactionsApi } from '../../api/transactions';
import { loadSettings } from '../../lib/settings';
import { Card } from '../ui/Card';
import { Redaction } from '../ui/Redaction';
import { Button } from '../ui/Button';

const ARC_CHAIN_ID = 5042002;
const BNB_CHAIN_ID = 56;
const BNB_USDT_DECIMALS = 18;

type WithdrawalCurrency = 'USDC' | 'USDT';

function parseBnbUsdtAmount(value: string): bigint {
  const pattern = /^\d+(\.\d{1,6})?$/;

  if (!pattern.test(value)) {
    throw new Error(
      'Enter a valid USDT amount with no more than six decimal places.'
    );
  }

  const [whole, fraction = ''] = value.split('.');

  return (
    BigInt(whole) * 10n ** BigInt(BNB_USDT_DECIMALS) +
    BigInt(fraction.padEnd(BNB_USDT_DECIMALS, '0'))
  );
}

function formatBnbUsdtAmount(value: bigint): string {
  const divisor = 10n ** BigInt(BNB_USDT_DECIMALS);
  const whole = value / divisor;
  const fraction = (value % divisor)
    .toString()
    .padStart(BNB_USDT_DECIMALS, '0')
    .replace(/0+$/, '');

  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export function BalanceCards() {
  const {
    public: publicUsdc,
    private: privateUsdc,
    bnb,
    refetch,
  } = useBalances();

  const { address, chainId } = useAccount();

  const [hidden, setHidden] = useState(
    () => loadSettings().hideBalancesByDefault
  );

  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawalCurrency, setWithdrawalCurrency] =
    useState<WithdrawalCurrency>('USDC');

  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [pin, setPin] = useState('');
  const [preview, setPreview] = useState<WithdrawalFeePreview | null>(null);

  const [loadingFee, setLoadingFee] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const fmt = (value: number) =>
    value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    });

  const isUsdtWithdrawal = withdrawalCurrency === 'USDT';

  const availableBalance = isUsdtWithdrawal
    ? bnb.private.value
    : privateUsdc.value;

  const formatWithdrawalAmount = (value: bigint) =>
    isUsdtWithdrawal
      ? formatBnbUsdtAmount(value)
      : formatUsdcAmount(value);

  const resetWithdrawal = () => {
    setShowWithdraw(false);
    setAmount('');
    setRecipient('');
    setPin('');
    setPreview(null);
    setError('');
    setSuccess('');
    setHasPin(null);
  };

  const openWithdrawal = async (currency: WithdrawalCurrency) => {
    setWithdrawalCurrency(currency);
    setShowWithdraw(true);
    setAmount('');
    setRecipient('');
    setPin('');
    setPreview(null);
    setError('');
    setSuccess('');
    setHasPin(null);
    setCheckingPin(true);

    try {
      const result = await transactionsApi.getPinStatus();
      setHasPin(result.hasPin);
    } catch {
      setError(
        'Could not verify your transaction PIN status. Please try again.'
      );
    } finally {
      setCheckingPin(false);
    }
  };

  const estimateFee = async () => {
    try {
      setError('');
      setSuccess('');
      setPreview(null);

      const trimmedAmount = amount.trim();

      if (!/^\d+(\.\d{1,6})?$/.test(trimmedAmount)) {
        throw new Error(
          `Enter a valid ${withdrawalCurrency} amount with no more than six decimal places.`
        );
      }

      const grossAmount = isUsdtWithdrawal
        ? parseBnbUsdtAmount(trimmedAmount)
        : parseUsdcAmount(trimmedAmount);

      if (Number(trimmedAmount) > availableBalance) {
        throw new Error(`Insufficient private ${withdrawalCurrency} balance.`);
      }

      setLoadingFee(true);

      const feePreview = isUsdtWithdrawal
        ? await getBnbWithdrawalFeePreview(grossAmount)
        : await getArcWithdrawalFeePreview(grossAmount, 'USDC');

      setPreview(feePreview);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not estimate withdrawal fee.'
      );
    } finally {
      setLoadingFee(false);
    }
  };

  const handleWithdraw = async () => {
    if (!preview) return;

    if (!/^0x[a-fA-F0-9]{40}$/.test(recipient.trim())) {
      setError('Enter a valid recipient wallet address.');
      return;
    }

    if (!/^\d{6}$/.test(pin)) {
      setError('Enter your six-digit transaction PIN.');
      return;
    }

    let authorizedWithdrawalId: string | null = null;

    try {
      setError('');
      setSuccess('');
      setWithdrawing(true);

      const expectedChainId = isUsdtWithdrawal
        ? BNB_CHAIN_ID
        : ARC_CHAIN_ID;

      if (Number(chainId) !== expectedChainId) {
        throw new Error(
          `Please switch your wallet to ${
            isUsdtWithdrawal ? 'BNB Chain Mainnet' : 'Arc Testnet'
          } before withdrawing.`
        );
      }

      const authorization = await transactionsApi.authorizeWithdrawal({
        pin,
        grossAmount: Number(formatWithdrawalAmount(preview.grossAmount)),
        feeAmount: Number(formatWithdrawalAmount(preview.feeAmount)),
        netAmount: Number(formatWithdrawalAmount(preview.netAmount)),
        recipientAddress: recipient.trim(),
        chainId: expectedChainId,
        currency: withdrawalCurrency,
      });

      authorizedWithdrawalId = authorization.id;

      const txHash = isUsdtWithdrawal
        ? await withdrawBnbPrivateUsdt(recipient.trim(), preview)
        : await withdrawArcPrivateUsdc(recipient.trim(), preview);

      await transactionsApi.submitWithdrawal(authorization.id, txHash);

      setSuccess(
        `${withdrawalCurrency} withdrawal submitted successfully. Transaction: ${txHash}`
      );

      setPin('');
      setPreview(null);
      setAmount('');
      setRecipient('');
      refetch();
    } catch (err) {
      const responseMessage = (
        err as { response?: { data?: { message?: string; title?: string } } }
      )?.response?.data?.message;

      const titleMessage = (
        err as { response?: { data?: { title?: string } } }
      )?.response?.data?.title;

      const message =
        responseMessage ||
        titleMessage ||
        (err instanceof Error ? err.message : 'Withdrawal failed.');

      setError(
        authorizedWithdrawalId
          ? `${message} If the wallet transaction was submitted, check your transaction history before retrying.`
          : message
      );

      setPin('');
    } finally {
      setWithdrawing(false);
    }
  };

  const showUsdcShieldHint =
    publicUsdc.value > 0 &&
    privateUsdc.value === 0 &&
    !privateUsdc.loading;

  const showBnbShieldHint =
    bnb.public.value > 0 &&
    bnb.private.value === 0 &&
    !bnb.private.loading;

  return (
    <section className="app-balance-section mb-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="app-section-heading">Balances</h2>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={refetch}
            className="app-text-button"
          >
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setHidden((value) => !value)}
            className="app-text-button"
          >
            {hidden ? 'Show' : 'Hide'}
          </button>
        </div>
      </div>

      <div className="app-balance-grid app-stagger grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="balance-card">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="balance-card__currency">USDC</h3>
            <span className="balance-card__network">Arc Testnet</span>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-1 text-xs text-text-muted">Public wallet</p>
              <div className="balance-card__public font-mono tabular">
                {publicUsdc.loading
                  ? '…'
                  : hidden
                    ? <Redaction width="8rem" />
                    : `${fmt(publicUsdc.value)} USDC`}
              </div>

              {publicUsdc.error && (
                <p className="mt-1 text-xs text-danger">
                  {publicUsdc.error}
                </p>
              )}
            </div>

            <div className="border-t border-border pt-3">
              <p className="mb-1 text-xs text-text-muted">
                Private balance
              </p>
              <div className="balance-card__private font-mono tabular">
                {privateUsdc.loading
                  ? '…'
                  : hidden
                    ? <Redaction width="8rem" />
                    : `${fmt(privateUsdc.value)} USDC`}
              </div>

              {privateUsdc.error ? (
                <p className="mt-2 text-xs text-danger">
                  {privateUsdc.error}
                </p>
              ) : showUsdcShieldHint ? (
                <p className="mt-2 text-xs text-text-muted">
                  Your public funds are not shielded yet.{' '}
                  <a
                    href="https://pay.hinkal.io"
                    target="_blank"
                    rel="noreferrer"
                    className="text-text underline"
                  >
                    Shield on Hinkal
                  </a>.
                </p>
              ) : (
                <p className="mt-2 text-xs text-text-muted">
                  Shielded by Hinkal — not visible on-chain.
                </p>
              )}
            </div>

            <Button
              className="w-full"
              disabled={
                privateUsdc.loading ||
                !!privateUsdc.error ||
                privateUsdc.value <= 0
              }
              onClick={() => void openWithdrawal('USDC')}
            >
              Withdraw USDC
            </Button>
          </div>
        </Card>

        <Card className="balance-card">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="balance-card__currency">USDT</h3>
            <span className="balance-card__network">
              BNB Chain Mainnet
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <p className="mb-1 text-xs text-text-muted">
                Public wallet
              </p>

              <div className="balance-card__public font-mono tabular">
                {bnb.public.loading
                  ? '…'
                  : hidden
                    ? <Redaction width="8rem" />
                    : `${fmt(bnb.public.value)} USDT`}
              </div>

              {bnb.public.error && (
                <p className="mt-1 text-xs text-danger">
                  {bnb.public.error}
                </p>
              )}
            </div>

            <div className="border-t border-border pt-3">
              <p className="mb-1 text-xs text-text-muted">
                Private balance
              </p>

              <div className="balance-card__private font-mono tabular">
                {bnb.private.loading
                  ? '…'
                  : hidden
                    ? <Redaction width="8rem" />
                    : `${fmt(bnb.private.value)} USDT`}
              </div>

              {bnb.private.error ? (
                <p className="mt-2 text-xs text-danger">
                  {bnb.private.error}
                </p>
              ) : showBnbShieldHint ? (
                <p className="mt-2 text-xs text-text-muted">
                  Your public USDT is not shielded yet.{' '}
                  <a
                    href="https://pay.hinkal.io"
                    target="_blank"
                    rel="noreferrer"
                    className="text-text underline"
                  >
                    Shield on Hinkal
                  </a>.
                </p>
              ) : (
                <p className="mt-2 text-xs text-text-muted">
                  Shielded by Hinkal — not visible on-chain.
                </p>
              )}
            </div>

            <Button
              className="w-full"
              disabled={
                bnb.private.loading ||
                !!bnb.private.error ||
                bnb.private.value <= 0
              }
              onClick={() => void openWithdrawal('USDT')}
            >
              Withdraw USDT
            </Button>
          </div>
        </Card>
      </div>

      {showWithdraw && (
        <div className="mt-4">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-medium">
                Withdraw private {withdrawalCurrency}
              </h3>

              <button
                onClick={resetWithdrawal}
                className="text-sm text-text-muted hover:text-text"
                disabled={withdrawing}
              >
                Close
              </button>
            </div>

            {checkingPin ? (
              <p className="text-sm text-text-muted">
                Checking transaction PIN...
              </p>
            ) : hasPin === false ? (
              <div className="space-y-3">
                <p className="text-sm text-danger">
                  You need to configure a transaction PIN before withdrawing.
                </p>

                <Link to="/app/settings" className="w-full">
                  Go to Settings
                </Link>
              </div>
            ) : hasPin === null ? (
              <p className="text-sm text-danger">
                {error || 'Could not verify your transaction PIN status.'}
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs text-text-muted">
                    Recipient wallet address
                  </label>

                  <input
                    value={recipient}
                    onChange={(event) => {
                      setRecipient(event.target.value);
                      setPreview(null);
                    }}
                    placeholder="0x..."
                    className="w-full rounded-sm border border-border bg-bg px-3 py-3 text-sm outline-none focus:border-accent"
                    disabled={withdrawing}
                  />

                  {address && (
                    <p className="mt-1 text-xs text-text-muted">
                      Connected wallet: {address}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-xs text-text-muted">
                    Amount to deduct from private balance ({withdrawalCurrency})
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.000001"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      setPreview(null);
                    }}
                    placeholder="0.00"
                    className="w-full rounded-sm border border-border bg-bg px-3 py-3 text-sm outline-none focus:border-accent"
                    disabled={withdrawing}
                  />

                  <p className="mt-1 text-xs text-text-muted">
                    Available: {fmt(availableBalance)} {withdrawalCurrency}
                  </p>

                  <p className="mt-1 text-xs text-text-muted">
                    Maximum precision: six decimal places.
                  </p>
                </div>

                <Button
                  className="w-full"
                  variant="ghost"
                  onClick={estimateFee}
                  loading={loadingFee}
                  disabled={!amount || withdrawing || loadingFee}
                >
                  Estimate fee
                </Button>

                {preview && (
                  <div className="rounded-sm bg-bg p-4 text-sm">
                    <div className="flex justify-between gap-3 py-1">
                      <span className="text-text-muted">
                        Amount deducted
                      </span>
                      <span>
                        {formatWithdrawalAmount(preview.grossAmount)} {withdrawalCurrency}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 py-1">
                      <span className="text-text-muted">
                        Estimated fee
                      </span>
                      <span>
                        {formatWithdrawalAmount(preview.feeAmount)} {withdrawalCurrency}
                      </span>
                    </div>

                    <div className="mt-2 flex justify-between gap-3 border-t border-border pt-3 font-medium">
                      <span>Recipient receives</span>
                      <span>
                        {formatWithdrawalAmount(preview.netAmount)} {withdrawalCurrency}
                      </span>
                    </div>

                    <p className="mt-3 text-xs text-text-muted">
                      The fee is deducted from the amount entered, not charged
                      on top.
                    </p>
                  </div>
                )}

                {preview && (
                  <div>
                    <label className="mb-2 block text-xs text-text-muted">
                      Transaction PIN
                    </label>

                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={6}
                      value={pin}
                      onChange={(event) =>
                        setPin(event.target.value.replace(/\D/g, ''))
                      }
                      placeholder="Enter your six-digit PIN"
                      className="w-full rounded-sm border border-border bg-bg px-3 py-3 text-sm outline-none focus:border-accent"
                      disabled={withdrawing}
                    />

                    <p className="mt-1 text-xs text-text-muted">
                      Your PIN is verified securely by SafeBill before the
                      withdrawal is submitted.
                    </p>
                  </div>
                )}

                {error && (
                  <p className="text-xs text-danger">{error}</p>
                )}

                {success && (
                  <p className="break-all text-xs text-text-muted">
                    {success}
                  </p>
                )}

                <Button
                  className="w-full"
                  onClick={handleWithdraw}
                  loading={withdrawing}
                  disabled={
                    !preview ||
                    !recipient.trim() ||
                    pin.length !== 6 ||
                    withdrawing
                  }
                >
                  Confirm {withdrawalCurrency} withdrawal
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}
