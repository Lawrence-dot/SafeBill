import { api } from './client';

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  userType?: string;
  businessName: string | null;
  receiptBorderColor?: string | null;
  receiptLogoDataUrl?: string | null;
  receiptFooterDesign?: string | null;
  receiptFooterMessage?: string | null;
  receiptShowPaymentBreakdown?: boolean;
  receiptShowTransactionRefs?: boolean;
  receiptShowQr?: boolean;
  receiptShowMemo?: boolean;
  interests?: string[];
  industry?: string | null;
  location?: string | null;
  primaryGoal?: string | null;
  onboarded?: boolean;
  walletAddress?: string | null;
  createdAt?: string;
}

export interface UpdateProfilePayload {
  businessName?: string | null;
  receiptBorderColor?: string | null;
  receiptLogoDataUrl?: string | null;
  receiptFooterDesign?: string | null;
  receiptFooterMessage?: string | null;
  receiptShowPaymentBreakdown?: boolean;
  receiptShowTransactionRefs?: boolean;
  receiptShowQr?: boolean;
  receiptShowMemo?: boolean;
  fullName?: string;
}

export const profileApi = {
  get: () => api.get<Profile>('/v1/auth/me').then((r) => r.data),
  update: (payload: UpdateProfilePayload) =>
    api.patch<Profile>('/v1/auth/profile', payload).then((r) => r.data),
};
