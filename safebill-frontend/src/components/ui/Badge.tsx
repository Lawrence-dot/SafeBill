interface Props {
  status: string;
}

const map: Record<string, { label: string; cls: string }> = {
  pending:       { label: 'Pending',        cls: 'text-text-muted' },
  partiallypaid: { label: 'Partially paid', cls: 'text-accent' },
  paid:          { label: 'Paid',           cls: 'text-success' },
  expired:       { label: 'Expired',        cls: 'text-danger' },
};

export function StatusBadge({ status }: Props) {
  // Unknown statuses fall back to the raw value instead of crashing the page.
  const { label, cls } = map[status.toLowerCase()] ?? {
    label: status,
    cls: 'text-text-muted',
  };

  return (
    <span
      className={`inline-flex items-center rounded-pill px-2 py-1 text-xs font-medium
        bg-surface-2 ${cls}`}
    >
      {label}
    </span>
  );
}