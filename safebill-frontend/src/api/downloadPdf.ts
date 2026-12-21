export function downloadPdf(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(
    new Blob([blob], { type: 'application/pdf' })
  );

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(url);
}