
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ReceiveVaultNetwork } from '@hinkal/common';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { getHinkal, ARC_CHAIN_ID } from '../../lib/hinkal';
import { BNB_CHAIN_ID } from '../../lib/wagmi';
import { invoicesApi } from '../../api/invoices';

const schema = z.object({
  clientRef: z.string().min(1, 'Required').max(80),
  memo: z.string().min(1, 'Required').max(140),
  currency: z.enum(['USDC', 'USDT']),
  amount: z.coerce.number().positive('Must be greater than 0'),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export function QuickCreateInvoice() {
  const [open, setOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { currency: 'USDC' },
  });

  const selectedCurrency = watch('currency');
  const selectedChainId =
    selectedCurrency === 'USDT' ? BNB_CHAIN_ID : ARC_CHAIN_ID;

  async function onSubmit(values: FormOutput) {
    const hinkal = getHinkal();

    if (!hinkal) {
      setSubmitError('Private session is not ready.');
      return;
    }

    setSubmitError(null);

    try {
      const record = await hinkal.createReceiveAddress(
        ReceiveVaultNetwork.Evm,
        true
      );

      const invoice = await invoicesApi.create({
        clientRef: values.clientRef,
        currency: values.currency,
        chainId: selectedChainId,
        amount: values.amount,
        memo: values.memo,
        linkId: record.vaultAddress,
      });

      await queryClient.invalidateQueries({ queryKey: ['invoices'] });

      reset({ currency: 'USDC' });
      setOpen(false);

      navigate(`/app/invoices/${invoice.id}`);
    } catch (e) {
      setSubmitError(
        e instanceof Error ? e.message : 'Could not create invoice.'
      );
    }
  }

  if (!open) {
    return (
      <div className="flex items-center justify-between rounded-md bg-surface px-6 py-4">
        <div className="pr-2">
          <p className="text-sm font-medium">Create an invoice</p>
          <p className="text-xs text-text-muted">Takes about 10 seconds.</p>
        </div>

        <Button onClick={() => setOpen(true)}>New invoice</Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-md bg-surface-2 p-6"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-medium">New invoice</h2>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="cursor-pointer text-xs text-text-muted hover:text-text"
        >
          Cancel
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          id="quick-clientRef"
          label="Client"
          placeholder="Acme Studio"
          {...register('clientRef')}
          error={errors.clientRef?.message}
        />

        <Input
          id="quick-memo"
          label="Description"
          placeholder="Logo design — Q1"
          {...register('memo')}
          error={errors.memo?.message}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[1fr_160px_auto] md:items-end">
        <Input
          id="quick-amount"
          label={`Amount (${selectedCurrency})`}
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
            htmlFor="quick-currency"
            className="text-sm text-text-muted"
          >
            Currency
          </label>
          <select
            id="quick-currency"
            {...register('currency')}
            className="min-h-11 rounded-sm border border-line bg-surface px-3 py-2 text-text focus:border-accent focus:outline-none"
          >
            <option value="USDC">USDC · Arc Testnet</option>
            <option value="USDT">USDT · BNB Chain</option>
          </select>
        </div>

        <Button type="submit" loading={isSubmitting}>
          Create
        </Button>
      </div>

      {submitError && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {submitError}
        </p>
      )}
    </form>
  );
}
