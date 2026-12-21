// TEMPORARY: shows errors on screen so they can be read on a phone without a console.
let box: HTMLPreElement | null = null;

export function showErr(label: string, e: unknown) {
  const err = e as any;

  if (!box) {
    box = document.createElement('pre');
    box.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;z-index:99999;' +
      'background:#200;color:#fcc;font-size:11px;padding:8px;white-space:pre-wrap;margin:0';
    box.addEventListener('click', () => {
      box?.remove();
      box = null;
    });
    document.body.appendChild(box);
  }

  let cause = '';
  try {
    cause = JSON.stringify(err?.cause ?? err?.details ?? err?.data ?? '', null, 1);
  } catch {
    cause = String(err?.cause ?? '');
  }

  box.textContent +=
    `\n---\n${label}\n${err?.message ?? String(err)}\nCAUSE: ${cause}\n${err?.stack ?? ''}\n`;
}