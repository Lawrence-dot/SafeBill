import { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDisconnect, useAccount } from 'wagmi';
import { toast } from 'sonner';
import { api } from '../api/client';
import { useTheme } from '../hooks/useTheme';
import { loadSettings, saveSettings, type AppSettings } from '../lib/settings';
import { clearWalletSession } from '../lib/walletAuth';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

const DEFAULT_BORDER = '#F0B90B';
const MAX_LOGO_BYTES = 250_000;
const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;
const ACCEPTED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];

const PRESET_COLORS = [
  '#F0B90B', '#0ECB81', '#3B82F6', '#8B5CF6',
  '#EC4899', '#FF5C6C', '#262930', '#0B0E11',
];

interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  receiptBorderColor: string | null;
  receiptLogoDataUrl: string | null;
}

interface ProfilePatch {
  receiptBorderColor: string;
  // Backend contract: null = leave unchanged, "" = clear.
  receiptLogoDataUrl: string;
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  // ---- Local app settings (stored in the browser) ----
  const [settings, setSettingsState] = useState<AppSettings>(() => loadSettings());

  function updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    const next = { ...settings, [key]: value };
    setSettingsState(next);
    saveSettings(next);
  }

  // ---- Receipt customization (stored on the user profile) ----
  const { data: profile, isLoading } = useQuery<UserProfile>({
    queryKey: ['profile'],
    queryFn: () => api.get('/v1/auth/me').then((r) => r.data),
  });

  const [borderColor, setBorderColor] = useState(DEFAULT_BORDER);
  const [hexInput, setHexInput] = useState(DEFAULT_BORDER);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Sync the form whenever the saved profile loads or changes.
  useEffect(() => {
    if (!profile) return;
    const saved = profile.receiptBorderColor ?? DEFAULT_BORDER;
    setBorderColor(saved);
    setHexInput(saved);
    setLogoDataUrl(profile.receiptLogoDataUrl);
  }, [profile]);

  const savedBorder = profile?.receiptBorderColor ?? DEFAULT_BORDER;
  const savedLogo = profile?.receiptLogoDataUrl ?? null;
  const isDirty =
    borderColor.toUpperCase() !== savedBorder.toUpperCase() || logoDataUrl !== savedLogo;

  const saveMutation = useMutation({
    mutationFn: (payload: ProfilePatch) =>
      api.patch('/v1/auth/profile', payload).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Receipt style saved');
    },
    onError: () => {
      toast.error('Could not save receipt style. Please try again.');
    },
  });

  function applyBorder(color: string) {
    setBorderColor(color);
    setHexInput(color);
  }

  function handleHexChange(value: string) {
    const withHash = value.startsWith('#') ? value : `#${value}`;
    setHexInput(withHash);
    if (HEX_REGEX.test(withHash)) setBorderColor(withHash);
  }

  function handleLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_LOGO_TYPES.includes(file.type)) {
      setLogoError('Use a PNG, JPG, SVG or WebP image.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo must be under 250KB.');
      return;
    }

    setLogoError(null);
    const reader = new FileReader();
    reader.onload = () => setLogoDataUrl(reader.result as string);
    reader.readAsDataURL(file);
  }

  function removeLogo() {
    setLogoDataUrl(null);
    setLogoError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleReset() {
    applyBorder(savedBorder);
    setLogoDataUrl(savedLogo);
    setLogoError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleSave() {
    saveMutation.mutate({
      receiptBorderColor: borderColor.toUpperCase(),
      receiptLogoDataUrl: logoDataUrl ?? '',
    });
  }

  function handleSignOut() {
    if (!window.confirm('Sign out? You will need to reconnect your wallet.')) return;
    clearWalletSession();
    disconnect();
    window.location.href = '/';
  }

  return (
    <div className="max-w-2xl">
      <header className="sticky top-14 lg:top-0 z-10 bg-bg pt-4 lg:pt-8 pb-6 mb-4">
        <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
        <p className="mt-2 text-sm text-text-muted">
          Appearance, receipts, defaults, and session.
        </p>
      </header>

      <div className="flex flex-col gap-6">
        {/* Appearance */}
        <Card>
          <h2 className="mb-4 text-sm font-medium">Appearance</h2>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm">Theme</p>
              <p className="mt-1 text-xs text-text-muted">Choose how SafeBill looks.</p>
            </div>
            <div role="group" aria-label="Theme" className="inline-flex rounded-sm bg-bg p-1">
              {(['dark', 'light'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTheme(option)}
                  aria-pressed={theme === option}
                  className={`rounded-sm px-4 py-2 text-sm capitalize transition-colors duration-150 cursor-pointer ${
                    theme === option ? 'bg-accent text-bg' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Receipt customization */}
        <Card>
          <h2 className="mb-1 text-sm font-medium">Receipt customization</h2>
          <p className="mb-4 text-xs text-text-muted">
            Set once. Applies to every receipt you generate from now on.
          </p>

          {isLoading ? (
            <div className="text-sm text-text-muted">Loading…</div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Border color */}
              <div className="flex flex-col gap-2">
                <label className="text-sm text-text-muted">Border color</label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => applyBorder(c)}
                      aria-label={`Use color ${c}`}
                      aria-pressed={borderColor.toUpperCase() === c}
                      className={`h-9 w-9 rounded-sm border-2 transition-transform duration-150 cursor-pointer ${
                        borderColor.toUpperCase() === c
                          ? 'border-text scale-110'
                          : 'border-line'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="color"
                    value={borderColor}
                    onChange={(e) => applyBorder(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded-sm border border-line bg-surface"
                    aria-label="Custom border color"
                  />
                </div>
                <div className="max-w-40">
                  <Input
                    id="border-hex"
                    label="Hex code"
                    value={hexInput}
                    maxLength={7}
                    onChange={(e) => handleHexChange(e.target.value)}
                    error={
                      HEX_REGEX.test(hexInput) ? undefined : 'Use a 6-digit hex, e.g. #F0B90B'
                    }
                  />
                </div>
              </div>

              {/* Logo */}
              <div className="flex flex-col gap-2">
                <label className="text-sm text-text-muted">Company logo</label>
                <div className="flex flex-wrap items-center gap-3">
                  {logoDataUrl && (
                    <img
                      src={logoDataUrl}
                      alt="Logo preview"
                      className="h-12 w-12 rounded-sm border border-line object-contain"
                    />
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept={ACCEPTED_LOGO_TYPES.join(',')}
                    onChange={handleLogo}
                    className="text-sm text-text-muted file:mr-3 file:rounded-sm file:border-0 file:bg-surface file:px-3 file:py-2 file:text-sm file:text-text file:cursor-pointer hover:file:bg-surface-2"
                  />
                  {logoDataUrl && (
                    <Button type="button" variant="ghost" onClick={removeLogo}>
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-text-muted">
                  PNG, JPG, SVG or WebP, max 250KB. Shown in the top-right of every receipt.
                </p>
                {logoError && <p className="text-xs text-danger">{logoError}</p>}
              </div>

              {/* Live preview */}
              <div className="flex flex-col gap-2">
                <label className="text-sm text-text-muted">Preview</label>
                <div
                  className="rounded-md bg-surface p-4"
                  style={{ border: `2px solid ${borderColor}` }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-text-muted">Receipt</p>
                      <p className="mt-1 text-sm font-medium">
                        {settings.defaultIssuerName || 'Your business name'}
                      </p>
                    </div>
                    {logoDataUrl && (
                      <img
                        src={logoDataUrl}
                        alt=""
                        className="h-10 w-10 object-contain"
                      />
                    )}
                  </div>
                  <p className="mt-4 font-mono text-lg">100.00 USDC</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  onClick={handleSave}
                  loading={saveMutation.isPending}
                  disabled={!isDirty || !HEX_REGEX.test(borderColor)}
                >
                  Save receipt style
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleReset}
                  disabled={!isDirty || saveMutation.isPending}
                >
                  Reset
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Invoice defaults */}
        <Card>
          <h2 className="mb-4 text-sm font-medium">Invoice defaults</h2>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="default-currency" className="text-sm text-text-muted">
                Default currency for new invoices
              </label>
              <select
                id="default-currency"
                value={settings.defaultCurrency}
                onChange={(e) =>
                  updateSetting('defaultCurrency', e.target.value as 'USDC' | 'USDT')
                }
                className="min-h-11 rounded-sm bg-surface border border-line px-3 py-2 text-text
                           focus:border-accent focus:outline-none"
              >
                <option value="USDC">USDC</option>
                <option value="USDT">USDT</option>
              </select>
            </div>

            <Input
              id="default-issuer"
              label="Default issuer name (used on receipts)"
              placeholder="Acme Freelance Studio"
              value={settings.defaultIssuerName}
              onChange={(e) => updateSetting('defaultIssuerName', e.target.value)}
            />
          </div>
        </Card>

        {/* Privacy */}
        <Card>
          <h2 className="mb-4 text-sm font-medium">Privacy</h2>
          <label className="flex items-center justify-between cursor-pointer gap-4">
            <div>
              <p className="text-sm">Hide balances by default</p>
              <p className="mt-1 text-xs text-text-muted">
                Dashboard balance cards start hidden until you click Show.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.hideBalancesByDefault}
              onChange={(e) => updateSetting('hideBalancesByDefault', e.target.checked)}
              className="h-5 w-5 accent-accent cursor-pointer"
            />
          </label>
        </Card>

        {/* Session */}
        <Card>
          <h2 className="mb-4 text-sm font-medium">Session</h2>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm">Wallet</p>
              <p className="mt-1 font-mono text-xs text-text-muted">
                {isConnected && address
                  ? `${address.slice(0, 6)}…${address.slice(-4)}`
                  : 'Not connected'}
              </p>
            </div>
            <Button variant="danger" onClick={handleSignOut} disabled={!isConnected}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}