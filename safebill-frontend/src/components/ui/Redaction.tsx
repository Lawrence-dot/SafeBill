interface Props {
  width?: string;
}

export function Redaction({ width = '4rem' }: Props) {
  return (
    <span
      aria-hidden
      className="inline-block h-4 rounded-sm bg-bg align-middle"
      style={{ width }}
    />
  );
}