interface IconProps {
  className?: string;
}

const shared = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

export function BrandMark({ className }: IconProps) {
  return (
    <svg viewBox="0 0 40 44" className={className} aria-hidden focusable="false">
      <path
        d="M20 2.5 36 8.3v11.9c0 9.3-6.1 16.3-16 21.3C10.1 36.5 4 29.5 4 20.2V8.3L20 2.5Z"
        fill="currentColor"
      />
      <path
        d="m11.7 21.7 6 6L29 14.5"
        fill="none"
        stroke="var(--brand-mark-check, #f7f5eb)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowUpRight({ className }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" className={className} {...shared}>
      <path d="M5 15 15 5M7 5h8v8" />
    </svg>
  );
}

export function ArrowDown({ className }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" className={className} {...shared}>
      <path d="M10 3v14M4.5 11.5 10 17l5.5-5.5" />
    </svg>
  );
}

export function ShieldCheck({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...shared}>
      <path d="M12 3 19 5.8v5.3c0 4.1-2.7 7.3-7 9.6-4.3-2.3-7-5.5-7-9.6V5.8L12 3Z" />
      <path d="m8.5 12 2.3 2.3 4.7-4.8" />
    </svg>
  );
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...shared}>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2.5" />
    </svg>
  );
}

export function ReceiptIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...shared}>
      <path d="M6 3.5h12v17l-2.3-1.5-2.4 1.5-2.6-1.5L8.3 20.5 6 19V3.5Z" />
      <path d="M9 8h6M9 12h6M9 16h3.5" />
    </svg>
  );
}

export function LinkIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...shared}>
      <path d="M10 14a4.2 4.2 0 0 0 5.9 0l3-3a4.2 4.2 0 0 0-5.9-5.9l-1.2 1.2" />
      <path d="M14 10a4.2 4.2 0 0 0-5.9 0l-3 3a4.2 4.2 0 0 0 5.9 5.9l1.2-1.2" />
    </svg>
  );
}

export function ChartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...shared}>
      <path d="M4 19.5h16M6.5 16V9M12 16V5M17.5 16v-4" />
    </svg>
  );
}
