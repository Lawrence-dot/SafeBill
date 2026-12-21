import { useEffect, useState } from 'react';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { useProfile } from '../../hooks/useProfile';

interface Props {
  onSubmit: (payload: {
    issuerName: string;
    notes: string | null;
  }) => void;
  onCancel?: () => void;
  submitting: boolean;
}

export function GenerateReceiptForm({ onSubmit, onCancel, submitting }: Props) {
  const { data: profile } = useProfile();
  const [issuerName, setIssuerName] = useState('');
  const [touched, setTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Pre-fill from the profile's business name once, unless the user has
  // already started typing.
  useEffect(() => {
    if (!touched && profile?.businessName) {
      setIssuerName(profile.businessName);
    }
  }, [profile?.businessName, touched]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!issuerName.trim()) {
      setError('Issuer name is required');
      return;
    }
    setError(null);
    onSubmit({
      issuerName: issuerName.trim(),
      notes: notes.trim() === '' ? null : notes.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-xs text-text-muted">
        Border color and logo are pulled from your{' '}
        <span className="text-text">Settings</span>. Change them there once and every
        receipt uses them.
      </p>

      <Input
        id="receipt-issuer"
        label="Your name or business"
        placeholder="Acme Technologies"
        value={issuerName}
        onChange={(e) => {
          setIssuerName(e.target.value);
          setTouched(true);
        }}
        error={error ?? undefined}
      />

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