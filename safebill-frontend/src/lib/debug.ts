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

// TEMPORARY: signs a plain message outside Hinkal to see whether the wallet itself rejects personal_sign.
export async function runSignTests(connector: any, address: string) {
  const text = 'SafeBill sign test';
  const hex =
    '0x' +
    Array.from(new TextEncoder().encode(text))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  const eth: any = (window as any).ethereum;
  const prov: any = await connector.getProvider();

  showErr('same provider object?', new Error(String(prov === eth)));

  const tests: [string, any, string][] = [
    ['connector provider, text', prov, text],
    ['connector provider, hex', prov, hex],
    ['window.ethereum, text', eth, text],
    ['window.ethereum, hex', eth, hex],
  ];

  for (const [label, p, msg] of tests) {
    if (!p) {
      showErr(`TEST ${label}`, new Error('provider missing'));
      continue;
    }
    try {
      const sig = await p.request({ method: 'personal_sign', params: [msg, address] });
      showErr(`TEST ${label}: OK`, new Error(String(sig).slice(0, 20)));
    } catch (e: any) {
      showErr(`TEST ${label}: FAILED code=${e?.code}`, e);
    }
  }
}