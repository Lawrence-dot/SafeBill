import { api } from './client';

export type ReceiptKind = 'payment' | 'settlement';

export interface Receipt {
  id: string;
  invoiceId: string;
  paymentEventId: string | null;
  kind: ReceiptKind;
  receiptNumber: string;
  issuerName: string;
  clientName: string;
  amount: number;
  relayFee: number | null;
  netAmount: number | null;
  invoiceAmount: number;
  currency: 'USDC' | 'USDT';
  paidAt: string;
  vaultAddress: string;
  txHash: string | null;
  paymentTxHashes: string | null;
  memo: string | null;
  notes: string | null;
  borderColor: string | null;
  logoDataUrl: string | null;
  footerDesign: string | null;
  footerMessage: string | null;
  showPaymentBreakdown: boolean | null;
  showTransactionRefs: boolean | null;
  showQr: boolean | null;
  showMemo: boolean | null;
  contentHash: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface GenerateReceiptPayload {
  paymentEventId: string;
  issuerName: string;
  notes?: string | null;
}

export interface GenerateSettlementPayload {
  issuerName: string;
  notes?: string | null;
}

export interface UpdateReceiptPayload {
  issuerName?: string;
  notes?: string | null;
}

export const receiptsApi = {
  list: () => api.get<Receipt[]>('/v1/receipts').then((r) => r.data),
  get: (id: string) => api.get<Receipt>(`/v1/receipts/${id}`).then((r) => r.data),
  getByInvoice: (invoiceId: string) =>
    api.get<Receipt>(`/v1/receipts/by-invoice/${invoiceId}`).then((r) => r.data),
  getSettlementByInvoice: (invoiceId: string) =>
    api.get<Receipt>(`/v1/receipts/settlement/by-invoice/${invoiceId}`).then((r) => r.data),
  getPublic: (receiptNumber: string) =>
    api.get<Receipt>(`/v1/receipts/public/${receiptNumber}`).then((r) => r.data),
  generate: (payload: GenerateReceiptPayload) =>
    api.post<Receipt>('/v1/receipts', payload).then((r) => r.data),
  generateSettlement: (invoiceId: string, payload: GenerateSettlementPayload) =>
    api.post<Receipt>(`/v1/receipts/settlement/${invoiceId}`, payload).then((r) => r.data),
  update: (id: string, payload: UpdateReceiptPayload) =>
    api.patch<Receipt>(`/v1/receipts/${id}`, payload).then((r) => r.data),

  // NEW — email the receipt
  email: (id: string, toEmail: string) =>
    api.post(`/v1/receipts/${id}/email`, { toEmail }).then((r) => r.data),

  pdfUrl: (id: string) => `${api.defaults.baseURL}/v1/receipts/${id}/pdf`,

    exportHistory: () =>
    api.get('/v1/receipts/export', {
      responseType: 'blob',
    }).then((r) => r.data),
};

export function downloadReceiptPdf(id: string, filename: string): void {
  void fetchReceiptPdf(id)
    .then((blob) => {
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    })
    .catch((e) => {
      console.error('[downloadReceiptPdf]', e);
      alert('Could not download PDF.');
    });
}

/**
 * Sends the server-generated (and therefore QR-bearing, customized) receipt
 * PDF to the browser's print dialog instead of printing the on-screen card.
 */
export async function printReceiptPdf(id: string): Promise<void> {
  const blob = await fetchReceiptPdf(id);
  const objectUrl = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '1px',
    height: '1px',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  });

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    iframe.remove();
    URL.revokeObjectURL(objectUrl);
  };

  iframe.onload = () => {
    try {
      const printWindow = iframe.contentWindow;
      if (!printWindow) throw new Error('Print view is unavailable.');

      printWindow.addEventListener('afterprint', cleanup, { once: true });
      printWindow.focus();
      printWindow.print();
      // Some browsers do not emit afterprint for embedded PDFs.
      window.setTimeout(cleanup, 60_000);
    } catch (error) {
      console.error('[printReceiptPdf]', error);
      // Keep the exact PDF available if the browser cannot print an iframe.
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(cleanup, 60_000);
    }
  };

  iframe.src = objectUrl;
  document.body.appendChild(iframe);
}

async function fetchReceiptPdf(id: string): Promise<Blob> {
  const token = localStorage.getItem('sb_access_token');
  if (!token) throw new Error('Your session has expired.');

  const response = await fetch(receiptsApi.pdfUrl(id), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`Download failed (${response.status})`);

  return response.blob();
}
