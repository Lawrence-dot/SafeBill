import { api } from '../api/client';

const TOKEN_KEY = 'sb_access_token';
const ADDRESS_KEY = 'sb_wallet_address';

interface NonceResponse {
  message: string;
  expiresAt: string;
}

interface VerifyResponse {
  accessToken: string;
  userId: string;
  address: string;
}

interface JwtPayload { exp?: number }

function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const [, payload] = token.split('.');
    if (!payload) return null;
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(padded + '='.repeat((4 - padded.length % 4) % 4));
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

function isJwtValid(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return false;
  return payload.exp * 1000 > Date.now() + 30_000;
}

export function clearWalletSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ADDRESS_KEY);
}

export async function ensureWalletSession(
  address: string,
  signMessageAsync: (args: { message: string }) => Promise<string>,
): Promise<string> {
  const cachedToken = localStorage.getItem(TOKEN_KEY);
  const cachedAddress = localStorage.getItem(ADDRESS_KEY);

  if (
    cachedToken &&
    cachedAddress?.toLowerCase() === address.toLowerCase() &&
    isJwtValid(cachedToken)
  ) {
    return cachedToken;
  }

  const { message } = await api
    .post<NonceResponse>('/v1/auth/wallet/nonce', { address })
    .then((r) => r.data);

  const signature = await signMessageAsync({ message });

  const { accessToken } = await api
    .post<VerifyResponse>('/v1/auth/wallet/verify', { address, signature })
    .then((r) => r.data);

  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(ADDRESS_KEY, address.toLowerCase());
  return accessToken;
}