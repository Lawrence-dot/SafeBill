
import { api } from './client';

export type InvoiceStatus = 'pending' | 'partiallypaid' | 'paid' | 'expired';

export type InvoiceCurrency = 'USDC' | 'USDT';

export interface PaymentSummary {
  id: string;
  amount: number;
  relayFee: number;
  txHash: string;
  blockNumber: number;
  detectedAt: string;
  receiptId: string | null;
}

export interface Invoice {
  id: string;
  clientRef: string;
  currency: InvoiceCurrency;
  chainId: number;
  amount: number;
  amountPaid: number;
  status: InvoiceStatus;
  linkId: string;
  memo: string | null;
  createdAt: string;
  paidAt: string | null;
  payments?: PaymentSummary[] | null;
}

export interface CreateInvoicePayload {
  clientRef: string;
  currency: InvoiceCurrency;
  chainId: number;
  amount: number;
  memo: string | null;
  linkId: string;
}

export interface UpdateInvoicePayload {
  clientRef?: string;
  memo?: string | null;
}

export const invoicesApi = {
  list: (opts?: { includePayments?: boolean }) =>
    api
      .get<Invoice[]>('/v1/invoices', {
        params: opts?.includePayments ? { includePayments: true } : undefined,
      })
      .then((r) => r.data),

  get: (id: string) => api.get<Invoice>(`/v1/invoices/${id}`).then((r) => r.data),

  create: (payload: CreateInvoicePayload) =>
    api.post<Invoice>('/v1/invoices', payload).then((r) => r.data),

  update: (id: string, payload: UpdateInvoicePayload) =>
    api.patch<Invoice>(`/v1/invoices/${id}`, payload).then((r) => r.data),

  remove: (id: string) => api.delete(`/v1/invoices/${id}`),

  listPayments: () =>
    api.get<PaymentSummary[]>('/v1/invoices/payments').then((r) => r.data),

  email: (id: string, toEmail: string) =>
    api.post(`/v1/invoices/${id}/email`, { toEmail }).then((r) => r.data),

  pdfUrl: (id: string) => `${api.defaults.baseURL}/v1/invoices/${id}/pdf`,

  exportHistory: (params?: { status?: string; q?: string }) =>
    api.get('/v1/invoices/export', {
      params,
      responseType: 'blob',
    }).then((r) => r.data),
};

/**
 * Fetches the invoice PDF with the auth header and triggers a browser
 * download. Mirrors downloadReceiptPdf in receipts.ts.
 */
export function downloadInvoicePdf(id: string, filename: string): void {
  const token = localStorage.getItem('sb_access_token');
  if (!token) return;

  const url = invoicesApi.pdfUrl(id);

  fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    .then((res) => {
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      return res.blob();
    })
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
      console.error('[downloadInvoicePdf]', e);
      alert('Could not download invoice PDF.');
    });
}
