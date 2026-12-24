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

interface RefreshResponse {
  accessToken?: string;
  user?: {
    walletAddress?: string | null;
  } | null;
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

function getRefreshUrl(): string {
  const base = api.defaults.baseURL ?? '';
  return `${base.replace(/\/$/, '')}/v1/auth/refresh`;
}

function getLogoutUrl(): string {
  const base = api.defaults.baseURL ?? '';
  return `${base.replace(/\/$/, '')}/v1/auth/logout`;
}

/**
 * Wallet sign-in is backed by a short-lived JWT and a 30-day, HttpOnly refresh
 * cookie. Reusing that cookie avoids asking the wallet for another sign-in
 * signature every time the JWT expires or the page is reloaded.
 *
 * `fetch` is intentional here: the shared axios client redirects every 401 to
 * /login, while a missing wallet-refresh cookie is an expected fallback path
 * to the signature login below.
 */
async function refreshWalletSession(address: string): Promise<string | null> {
  try {
    const response = await fetch(getRefreshUrl(), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) return null;

    const data = (await response.json()) as RefreshResponse;
    const refreshedAddress = data.user?.walletAddress?.toLowerCase();

    // A browser could also hold an email-login refresh cookie. Only reuse a
    // refreshed session when it belongs to the wallet that is connected now.
    if (
      !data.accessToken ||
      !refreshedAddress ||
      refreshedAddress !== address.toLowerCase()
    ) {
      return null;
    }

    localStorage.setItem(TOKEN_KEY, data.accessToken);
    localStorage.setItem(ADDRESS_KEY, address.toLowerCase());
    return data.accessToken;
  } catch {
    // Missing/blocked cross-site cookies simply fall back to signing in.
    return null;
  }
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

  const refreshedToken = await refreshWalletSession(address);
  if (refreshedToken) return refreshedToken;

  const { message } = await api
    .post<NonceResponse>('/v1/auth/wallet/nonce', { address })
    .then((r) => r.data);

  const signature = await signMessageAsync({ message });

  const { accessToken } = await api
    .post<VerifyResponse>(
      '/v1/auth/wallet/verify',
      { address, signature },
      { withCredentials: true },
    )
    .then((r) => r.data);

  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(ADDRESS_KEY, address.toLowerCase());
  return accessToken;
}

export async function logoutWalletSession(): Promise<void> {
  try {
    await fetch(getLogoutUrl(), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    // Clearing the local session and disconnecting the wallet still proceeds.
  }
}
