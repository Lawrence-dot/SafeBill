
export interface AppSettings {
  defaultCurrency: 'USDC' | 'USDT';
  defaultIssuerName: string;
  hideBalancesByDefault: boolean;
  logoUrl?: string;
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

    return {
      ...DEFAULTS,
      ...parsed,
      defaultCurrency: 'USDC',
      defaultIssuerName:
        typeof parsed.defaultIssuerName === 'string'
          ? parsed.defaultIssuerName
          : DEFAULTS.defaultIssuerName,
      hideBalancesByDefault:
        typeof parsed.hideBalancesByDefault === 'boolean'
          ? parsed.hideBalancesByDefault
          : DEFAULTS.hideBalancesByDefault,
    };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors.
  }
}
