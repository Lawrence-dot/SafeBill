import { api } from './client';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  model: string;
}

export interface InvoiceDraftResponse {
  clientRef: string | null;
  currency: 'USDC' | 'USDT' | null;
  amount: number | null;
  memo: string | null;
  missingFields: string[];
  instruction: string | null;
}

export const aiApi = {
  chat: (message: string, history: ChatTurn[]) =>
    api
      .post<ChatResponse>('/v1/ai/chat', { message, history })
      .then((r) => r.data),

  draftInvoice: (prompt: string, currency: 'USDC' | 'USDT') =>
    api
      .post<InvoiceDraftResponse>('/v1/ai/invoice-draft', { prompt, currency })
      .then((r) => r.data),
};