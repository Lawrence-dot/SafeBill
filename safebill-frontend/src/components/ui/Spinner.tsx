export function Spinner() {
  return (
    <div className="flex items-center justify-center py-16" aria-label="Loading">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-accent" />
    </div>
  );
}