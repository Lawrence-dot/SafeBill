
import { api } from './client';

export interface TransactionPinStatus {
  hasPin: boolean;
}

export interface SetTransactionPinRequest {
  pin: string;
}

export interface ChangeTransactionPinRequest {
  currentPin: string;
  newPin: string;
}

export interface AuthorizeWithdrawalRequest {
  pin: string;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  recipientAddress: string;
  chainId: number;
  currency: 'USDC' | 'USDT';
}

export interface AuthorizedWithdrawal {
  id: string;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  currency: 'USDC' | 'USDT';
  recipientAddress: string;
  chainId: number;
  status: string;
  createdAt: string;
}

export interface TransactionHistoryItem {
  id: string;
  direction: 'Incoming' | 'Outgoing';
  status: 'Authorized' | 'Pending' | 'Completed' | 'Failed';
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  currency: string;
  reference?: string | null;
  transactionHash?: string | null;
  recipientAddress?: string | null;
  chainId: number;
  createdAt: string;
}

export interface TransactionHistoryResponse {
  transactions: TransactionHistoryItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface TransactionHistoryParams {
  direction?: string;
  status?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export const transactionsApi = {
  getPinStatus: () =>
    api.get<TransactionPinStatus>('/v1/settings/transaction-pin')
      .then((r) => r.data),

  setPin: (payload: SetTransactionPinRequest) =>
    api.post('/v1/settings/transaction-pin', payload)
      .then((r) => r.data),

  changePin: (payload: ChangeTransactionPinRequest) =>
    api.put('/v1/settings/transaction-pin', payload)
      .then((r) => r.data),

  getHistory: (params: TransactionHistoryParams) =>
    api.get<TransactionHistoryResponse>('/v1/transactions', { params })
      .then((r) => r.data),

  authorizeWithdrawal: (payload: AuthorizeWithdrawalRequest) =>
    api.post<AuthorizedWithdrawal>(
      '/v1/transactions/withdrawals/authorize',
      payload,
    ).then((r) => r.data),

  submitWithdrawal: (withdrawalId: string, transactionHash: string) =>
    api.post(
      `/v1/transactions/withdrawals/${withdrawalId}/submit`,
      { transactionHash },
    ).then((r) => r.data),

  exportHistory: (params: TransactionHistoryParams) =>
    api.get('/v1/transactions/export', {
      params,
      responseType: 'blob',
    }).then((r) => r.data),
};
