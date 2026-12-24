interface Props {
  status: string;
}

const map: Record<string, { label: string; tone: string }> = {
  pending:       { label: 'Pending',        tone: 'pending' },
  partiallypaid: { label: 'Partially paid', tone: 'partial' },
  paid:          { label: 'Paid',           tone: 'paid' },
  expired:       { label: 'Expired',        tone: 'expired' },
};

export function StatusBadge({ status }: Props) {
  // Unknown statuses fall back to the raw value instead of crashing the page.
  const { label, tone } = map[status.toLowerCase()] ?? {
    label: status,
    tone: 'pending',
  };

  return (
    <span className={`status-badge status-badge--${tone}`}>
      {label}
    </span>
  );
}
