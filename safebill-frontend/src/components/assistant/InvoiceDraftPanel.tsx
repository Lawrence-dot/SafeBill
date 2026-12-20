import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ReceiveVaultNetwork } from '@hinkal/common';
import { aiApi, type InvoiceDraftResponse } from '../../api/ai';
import { invoicesApi } from '../../api/invoices';
import { getHinkal } from '../../lib/hinkal';
import { useHinkal } from '../../hooks/useHinkal';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface EditedDraft {
  clientRef: string;
  currency: 'USDC' | 'USDT';
  amount: number;
  memo: string;
}

export function InvoiceDraftPanel() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { status: hinkalStatus } = useHinkal();
  const ready = hinkalStatus === 'ready';

  const [prompt, setPrompt] = useState('');
  const [currency, setCurrency] = useState<'USDC' | 'USDT'>('USDC');
  const [draft, setDraft] = useState<InvoiceDraftResponse | null>(null);
  const [edited, setEdited] = useState<EditedDraft | null>(null);
  const [isDrafting, setIsDrafting] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsDrafting(true);
    setError(null);
    setDraft(null);
    setEdited(null);

    try {
      const response = await aiApi.draftInvoice(prompt.trim(), currency);
      setDraft(response);
      setEdited({
        clientRef: response.clientRef ?? '',
        currency: response.currency === 'USDT' ? 'USDT' : 'USDC',
        amount: response.amount ?? 0,
        memo: response.memo ?? '',
      });
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) setError('Your session expired. Sign in again.');
      else if (status === 502 || status === 503) setError('AI service is temporarily down.');
      else if (status === 400) setError('Could not parse that prompt. Try rephrasing.');
      else setError(err instanceof Error ? err.message : 'Could not draft invoice.');
    } finally {
      setIsDrafting(false);
    }
  }

  async function handleConfirm() {
    if (!edited) return;

    if (!edited.clientRef.trim()) {
      setError('Client name is required.');
      return;
    }
    if (edited.amount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!edited.memo.trim()) {
      setError('Description is required.');
      return;
    }

    const hinkal = getHinkal();
    if (!hinkal) {
      setError('Private session is not ready. Reconnect your wallet.');
      return;
    }

    const confirmed = window.confirm(
      `Create invoice for ${edited.clientRef.trim()} — ${edited.amount} ${edited.currency}?`,
    );
    if (!confirmed) return;

    setIsCreating(true);
    setError(null);

    try {
      const record = await hinkal.createReceiveAddress(ReceiveVaultNetwork.Evm);
      const linkId = record.vaultAddress;

      const invoice = await invoicesApi.create({
        clientRef: edited.clientRef.trim(),
        currency: edited.currency,
        amount: edited.amount,
        memo: edited.memo.trim(),
        linkId,
      });

      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
      navigate(`/app/invoices/${invoice.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invoice.');
    } finally {
      setIsCreating(false);
    }
  }

  function updateField<K extends keyof EditedDraft>(
    key: K,
    value: EditedDraft[K],
  ) {
    setEdited((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Prompt form */}
      <Card>
        <h2 className="mb-2 text-sm font-medium">Describe the invoice</h2>
        <p className="mb-4 text-xs text-text-muted">
          Write it in plain English. The assistant extracts the client, amount, and
          description — you review before anything is created.
        </p>

        <form onSubmit={handleDraft} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="draft-prompt" className="text-sm text-text-muted">
              Prompt
            </label>
            <textarea
              id="draft-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Create an invoice for John Doe for 150 USDC for website development"
              rows={3}
              disabled={isDrafting}
              className="min-h-[88px] resize-y rounded-sm border border-line bg-surface px-3 py-2
                         text-sm text-text placeholder:text-text-muted
                         focus:border-accent focus:outline-none
                         disabled:opacity-50"
            />
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-2 sm:w-40">
              <label htmlFor="draft-currency" className="text-sm text-text-muted">
                Currency
              </label>
              <select
                id="draft-currency"
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as 'USDC' | 'USDT')
                }
                disabled={isDrafting}
                className="min-h-11 rounded-sm bg-surface border border-line px-3 py-2 text-text
                           focus:border-accent focus:outline-none disabled:opacity-50"
              >
                <option value="USDC">USDC</option>
                <option value="USDT">USDT</option>
              </select>
            </div>

            <Button type="submit" loading={isDrafting} disabled={!prompt.trim()}>
              Draft invoice
            </Button>
          </div>
        </form>

        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">{error}</p>
        )}
      </Card>

      {/* Draft preview */}
      {draft && edited && (
        <Card>
          <h2 className="mb-2 text-sm font-medium">Preview</h2>

          {draft.instruction && (
            <p className="mb-4 text-xs text-text-muted">{draft.instruction}</p>
          )}

          {draft.missingFields.length > 0 && (
            <div className="mb-4 rounded-sm border border-accent bg-accent/10 px-3 py-2 text-xs text-accent">
              Missing fields: {draft.missingFields.join(', ')}. Fill them in below.
            </div>
          )}

          <div className="flex flex-col gap-4">
            <Input
              id="draft-client"
              label="Client name"
              placeholder="John Doe"
              value={edited.clientRef}
              onChange={(e) => updateField('clientRef', e.target.value)}
            />

            <Input
              id="draft-memo"
              label="Description"
              placeholder="Website development"
              value={edited.memo}
              onChange={(e) => updateField('memo', e.target.value)}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
              <Input
                id="draft-amount"
                label="Amount"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="150.00"
                value={edited.amount === 0 ? '' : edited.amount}
                onChange={(e) =>
                  updateField('amount', Number(e.target.value) || 0)
                }
                className="font-mono tabular"
              />
              <div className="flex flex-col gap-2">
                <label htmlFor="draft-preview-currency" className="text-sm text-text-muted">
                  Currency
                </label>
                <select
                  id="draft-preview-currency"
                  value={edited.currency}
                  onChange={(e) =>
                    updateField('currency', e.target.value as 'USDC' | 'USDT')
                  }
                  className="min-h-11 rounded-sm bg-surface border border-line px-3 py-2 text-text
                             focus:border-accent focus:outline-none"
                >
                  <option value="USDC">USDC</option>
                  <option value="USDT">USDT</option>
                </select>
              </div>
            </div>

            {!ready && (
              <p className="text-xs text-text-muted">
                Connect your wallet and wait for the private session to finish preparing.
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                onClick={handleConfirm}
                loading={isCreating}
                disabled={!ready}
              >
                Confirm & create invoice
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setDraft(null);
                  setEdited(null);
                  setError(null);
                }}
              >
                Discard
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}