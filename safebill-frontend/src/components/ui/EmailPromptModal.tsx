import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Input } from './Input';
import { Button } from './Button';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  onSubmit: (email: string) => void;
  submitting: boolean;
  error: string | null;
}

export function EmailPromptModal({
  open,
  onClose,
  title,
  description,
  onSubmit,
  submitting,
  error,
}: Props) {
  const [email, setEmail] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  // Reset the input every time the modal opens
  useEffect(() => {
    if (open) {
      setEmail('');
      setLocalError(null);
    }
  }, [open]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setLocalError('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setLocalError('Enter a valid email address');
      return;
    }
    setLocalError(null);
    onSubmit(trimmed);
  }

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="mb-4 text-sm text-text-muted">{description}</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="email-to"
          label="Recipient email"
          type="email"
          placeholder="customer@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={localError ?? undefined}
          autoFocus
        />
        {error && (
          <p role="alert" className="text-sm text-danger">{error}</p>
        )}
        <div className="flex gap-2">
          <Button type="submit" loading={submitting}>Send</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}