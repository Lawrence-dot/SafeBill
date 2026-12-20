interface Props {
  title: string;
}

export function PlaceholderPage({ title }: Props) {
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-text-muted">This section is not built yet.</p>
    </div>
  );
}