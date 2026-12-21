import { useState } from 'react';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

interface Props {
  onSubmit: (payload: { notes: string | null }) => void;
  onCancel?: () => void;
  submitting: boolean;
}

export function GenerateReceiptForm({ onSubmit, onCancel, submitting }: Props) {
  const [notes, setNotes] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit({
      notes: notes.trim() === '' ? null : notes.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-xs text-text-muted">
        Issuer name, border color and logo are pulled from your{' '}
        <span className="text-text">Settings</span>. Change them there once and
        every receipt will use them.
      </p>

      <Input
        id="receipt-notes"
        label="Notes (optional)"
        placeholder="Paid in full via Hinkal private transfer"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <div className="flex gap-2">
        <Button type="submit" loading={submitting}>Generate receipt</Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        )}
      </div>
    </form>
  );
}