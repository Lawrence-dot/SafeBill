export interface AppSettings {
  defaultCurrency: 'USDC' | 'USDT';
  defaultIssuerName: string;
  hideBalancesByDefault: boolean;
  logoUrl?: string;        // 收据 Logo 的 URL 或 base64
  borderColor?: string;  
}

const STORAGE_KEY = 'safebill_settings';

const DEFAULTS: AppSettings = {
  defaultCurrency: 'USDC',
  defaultIssuerName: '',
  hideBalancesByDefault: false,
};

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}