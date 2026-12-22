
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import { ReceiveVaultNetwork } from '@hinkal/common';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useHinkal } from '../hooks/useHinkal';
import { ARC_CHAIN_ID, getHinkal } from '../lib/hinkal';
import { BNB_CHAIN_ID } from '../lib/wagmi';
import { invoicesApi } from '../api/invoices';

const schema = z.object({
  clientRef: z.string().min(1, 'Client name is required').max(80),
  currency: z.enum(['USDC', 'USDT']),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  memo: z.string().min(1, 'Description is required').max(140),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export function InvoiceCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isConnected } = useAccount();
  const { status } = useHinkal();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { currency: 'USDC' },
  });

  const selectedCurrency = watch('currency');
  const selectedChainId =
    selectedCurrency === 'USDT' ? BNB_CHAIN_ID : ARC_CHAIN_ID;

  const ready = isConnected && status === 'ready';

  async function onSubmit(values: FormOutput) {
    const hinkal = getHinkal();

    if (!hinkal) {
      setSubmitError(
        'Private session is not ready. Reconnect your wallet and try again.',
      );
      return;
    }

    setSubmitError(null);

    try {
      const record = await hinkal.createReceiveAddress(
        ReceiveVaultNetwork.Evm,
        true,
      );

      const account = await hinkal.getReceiveVaultAccount();

      const registeredRecord = account.entries.find(
        (entry) =>
          entry.vaultAddress.toLowerCase() ===
            record.vaultAddress.toLowerCase() &&
          entry.index === record.index,
      );

      if (!registeredRecord) {
        throw new Error(
          'Hinkal receive address could not be verified. Please try again.',
        );
      }

      const invoice = await invoicesApi.create({
        clientRef: values.clientRef,
        currency: values.currency,
        chainId: selectedChainId,
        amount: values.amount,
        memo: values.memo,
        linkId: record.vaultAddress,
      });

      await queryClient.invalidateQueries({
        queryKey: ['invoices'],
      });

      navigate(`/app/invoices/${invoice.id}`);
    } catch (e) {
      setSubmitError(
        e instanceof Error ? e.message : 'Could not create invoice.',
      );
    }
  }

  return (
    <div className="max-w-xl">
      <header className="sticky top-14 z-10 mb-4 bg-bg pt-4 pb-6 lg:top-0 lg:pt-8">
        <h1 className="text-2xl font-medium tracking-tight">
          New invoice
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Your client will get a link they can pay with any wallet. The payment
          lands in your private balance — not on your public address.
        </p>
      </header>

      {!ready && (
        <p className="mb-6 text-sm text-text-muted">
          {isConnected
            ? 'Preparing your private session…'
            : 'Connect a wallet to create an invoice.'}
        </p>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
      >
        <Input
          id="clientRef"
          label="Client name"
          placeholder="Acme Studio"
          {...register('clientRef')}
          error={errors.clientRef?.message}
        />

        <Input
          id="memo"
          label="Description"
          placeholder="What is this invoice for? E.g. Logo design — Q1"
          {...register('memo')}
          error={errors.memo?.message}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_160px]">
          <Input
            id="amount"
            label="Amount"
            type="number"
            step={selectedCurrency === 'USDT' ? '0.000000000000000001' : '0.000001'}
            inputMode="decimal"
            placeholder="500.00"
            {...register('amount')}
            error={errors.amount?.message}
            className="font-mono tabular"
          />

          <div className="flex flex-col gap-2">
            <label
              htmlFor="currency"
              className="text-sm text-text-muted"
            >
              Currency
            </label>
            <select
              id="currency"
              {...register('currency')}
              className="min-h-11 rounded-sm border border-line bg-surface px-3 py-2 text-text focus:border-accent focus:outline-none"
            >
              <option value="USDC">USDC · Arc Testnet</option>
              <option value="USDT">USDT · BNB Chain</option>
            </select>
          </div>
        </div>

        <p className="text-xs text-text-muted">
          Payment network: {selectedCurrency === 'USDT' ? 'BNB Chain' : 'Arc Testnet'}
        </p>

        {submitError && (
          <p
            role="alert"
            className="rounded-sm border border-danger bg-surface px-3 py-2 text-sm text-danger"
          >
            {submitError}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:gap-3">
          <Button
            type="submit"
            loading={isSubmitting}
            disabled={!ready}
          >
            Create invoice
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/app')}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
