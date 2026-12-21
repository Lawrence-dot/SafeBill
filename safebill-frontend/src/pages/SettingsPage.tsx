
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAccount, useDisconnect } from 'wagmi';
import { toast } from 'sonner';
import { useProfile, useUpdateProfile } from '../hooks/useProfile';
import { useTheme } from '../hooks/useTheme';
import { loadSettings, saveSettings, type AppSettings } from '../lib/settings';
import { clearWalletSession } from '../lib/walletAuth';
import { transactionsApi } from '../api/transactions';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

const DEFAULT_BORDER = '#F0B90B';
const MAX_LOGO_BYTES = 250_000;
const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

const ACCEPTED_LOGO_TYPES = [
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
];

const PRESET_COLORS = [
  '#F0B90B',
  '#0ECB81',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#FF5C6C',
  '#262930',
  '#0B0E11',
];

type SettingsTab = 'business' | 'receipts' | 'preferences' | 'security';

const tabs: { id: SettingsTab; label: string; description: string }[] = [
  { id: 'business', label: 'Business', description: 'Business identity' },
  { id: 'receipts', label: 'Receipts', description: 'Receipt branding' },
  { id: 'preferences', label: 'Preferences', description: 'Appearance and defaults' },
  { id: 'security', label: 'Security', description: 'PIN and wallet session' },
];

export function SettingsPage() {
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();

  const fileRef = useRef<HTMLInputElement>(null);
  const tabScrollRef = useRef<HTMLDivElement>(null);
  const lastSyncedProfileIdRef = useRef<string | null>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab>('business');
  const [canScrollTabs, setCanScrollTabs] = useState(false);
  const [canScrollTabsLeft, setCanScrollTabsLeft] = useState(false);

  const [settings, setSettingsState] = useState<AppSettings>(() => {
    const loaded = loadSettings();

    return {
      ...loaded,
      defaultCurrency: 'USDC',
    };
  });

  function updateSetting<K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) {
    const next = { ...settings, [key]: value };
    setSettingsState(next);
    saveSettings(next);
  }

  // Keep the saved currency restricted to USDC on Arc Testnet.
  useEffect(() => {
    if (settings.defaultCurrency !== 'USDC') {
      updateSetting('defaultCurrency', 'USDC');
    }
  }, [settings.defaultCurrency]);

  // Business information
  const [businessName, setBusinessName] = useState('');
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [businessSuccess, setBusinessSuccess] = useState<string | null>(null);
  const [savingBusiness, setSavingBusiness] = useState(false);

  // Receipt customization
  const [borderColor, setBorderColor] = useState(DEFAULT_BORDER);
  const [hexInput, setHexInput] = useState(DEFAULT_BORDER);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [receiptSuccess, setReceiptSuccess] = useState<string | null>(null);
  const [savingReceipt, setSavingReceipt] = useState(false);

  // Transaction PIN
  const [hasTransactionPin, setHasTransactionPin] = useState(false);
  const [pinStatusLoading, setPinStatusLoading] = useState(true);
  const [pinStatusError, setPinStatusError] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  // Keep the tab navigation indicators in sync with horizontal scrolling.
  useEffect(() => {
    const element = tabScrollRef.current;
    if (!element) return;

    const updateScrollIndicator = () => {
      setCanScrollTabsLeft(element.scrollLeft > 4);
      setCanScrollTabs(
        element.scrollWidth > element.clientWidth &&
          element.scrollLeft + element.clientWidth < element.scrollWidth - 4
      );
    };

    updateScrollIndicator();

    element.addEventListener('scroll', updateScrollIndicator, {
      passive: true,
    });
    window.addEventListener('resize', updateScrollIndicator);

    return () => {
      element.removeEventListener('scroll', updateScrollIndicator);
      window.removeEventListener('resize', updateScrollIndicator);
    };
  }, [activeTab]);

  function scrollTabsRight() {
    tabScrollRef.current?.scrollBy({
      left: 180,
      behavior: 'smooth',
    });
  }

  function scrollTabsLeft() {
    tabScrollRef.current?.scrollBy({
      left: -180,
      behavior: 'smooth',
    });
  }

  useEffect(() => {
    if (!profile) return;

    const savedBorder = profile.receiptBorderColor ?? DEFAULT_BORDER;
    const savedLogo = profile.receiptLogoDataUrl ?? null;

    setBorderColor(savedBorder);
    setHexInput(savedBorder);
    setLogoDataUrl(savedLogo);

    if (lastSyncedProfileIdRef.current !== profile.id) {
      setBusinessName(profile.businessName ?? '');
      lastSyncedProfileIdRef.current = profile.id;
    }
  }, [profile]);

  useEffect(() => {
    let active = true;

    transactionsApi.getPinStatus()
      .then((result) => {
        if (!active) return;
        setHasTransactionPin(result.hasPin);
        setPinStatusError(false);
      })
      .catch(() => {
        if (!active) return;
        setPinStatusError(true);
        toast.error('Could not load transaction PIN status.');
      })
      .finally(() => {
        if (active) setPinStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const savedBorder = profile?.receiptBorderColor ?? DEFAULT_BORDER;
  const savedLogo = profile?.receiptLogoDataUrl ?? null;

  const isReceiptDirty =
    borderColor.toUpperCase() !== savedBorder.toUpperCase() ||
    logoDataUrl !== savedLogo;

  function applyBorder(color: string) {
    setBorderColor(color);
    setHexInput(color);
  }

  function handleHexChange(value: string) {
    const withHash = value.startsWith('#') ? value : `#${value}`;
    setHexInput(withHash);

    if (HEX_REGEX.test(withHash)) {
      setBorderColor(withHash);
    }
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

  function handleResetReceipt() {
    applyBorder(savedBorder);
    setLogoDataUrl(savedLogo);
    setLogoError(null);
    setReceiptSuccess(null);

    if (fileRef.current) fileRef.current.value = '';
  }

  async function handleSaveBusiness(e: React.FormEvent) {
    e.preventDefault();

    const trimmed = businessName.trim();

    if (trimmed.length > 120) {
      setBusinessError('Business name must be 120 characters or fewer.');
      return;
    }

    setBusinessError(null);
    setBusinessSuccess(null);
    setSavingBusiness(true);

    try {
      await updateProfile.mutateAsync({
        businessName: trimmed || null,
      });

      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setBusinessSuccess('Business name saved');
      setTimeout(() => setBusinessSuccess(null), 3000);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;

      if (status === 401) {
        setBusinessError('Your session expired. Sign in again.');
      } else if (status === 400) {
        setBusinessError('That business name was rejected.');
      } else {
        setBusinessError(
          err instanceof Error ? err.message : 'Could not save.'
        );
      }
    } finally {
      setSavingBusiness(false);
    }
  }

  async function handleSaveReceipt() {
    if (!HEX_REGEX.test(borderColor)) return;

    setReceiptSuccess(null);
    setSavingReceipt(true);

    try {
      await updateProfile.mutateAsync({
        receiptBorderColor: borderColor.toUpperCase(),
        receiptLogoDataUrl: logoDataUrl ?? '',
      });

      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setReceiptSuccess('Receipt style saved');
      toast.success('Receipt style saved');
      setTimeout(() => setReceiptSuccess(null), 3000);
    } catch {
      toast.error('Could not save receipt style. Please try again.');
    } finally {
      setSavingReceipt(false);
    }
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();

    if (!/^\d{6}$/.test(newPin)) {
      toast.error('Your transaction PIN must contain exactly 6 digits.');
      return;
    }

    if (newPin !== confirmPin) {
      toast.error('The PIN confirmation does not match.');
      return;
    }

    if (hasTransactionPin && !/^\d{6}$/.test(currentPin)) {
      toast.error('Enter your current six-digit PIN.');
      return;
    }

    setSavingPin(true);

    try {
      if (hasTransactionPin) {
        await transactionsApi.changePin({ currentPin, newPin });
        toast.success('Transaction PIN changed successfully.');
      } else {
        await transactionsApi.setPin({ pin: newPin });
        setHasTransactionPin(true);
        toast.success('Transaction PIN configured successfully.');
      }

      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    } catch (err) {
      const error = err as {
        response?: { data?: { message?: string } };
      };

      toast.error(
        error.response?.data?.message ?? 'Could not save transaction PIN.'
      );
    } finally {
      setSavingPin(false);
    }
  }

  function retryPinStatus() {
    setPinStatusLoading(true);
    setPinStatusError(false);

    transactionsApi.getPinStatus()
      .then((result) => {
        setHasTransactionPin(result.hasPin);
        setPinStatusError(false);
      })
      .catch(() => {
        setPinStatusError(true);
        toast.error('Could not load transaction PIN status.');
      })
      .finally(() => setPinStatusLoading(false));
  }

  function handleSignOut() {
    if (!window.confirm('Sign out? You will need to reconnect your wallet.')) {
      return;
    }

    clearWalletSession();
    disconnect();
    window.location.href = '/';
  }

  if (isLoading) {
    return (
      <div className="w-full max-w-4xl px-4 py-8 text-sm text-text-muted sm:px-6">
        Loading settings...
      </div>
    );
  }

  const previewIssuerName =
    businessName.trim() ||
    settings.defaultIssuerName ||
    'Your business name';

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5 overflow-x-hidden px-3 pb-10 sm:space-y-6 sm:px-5 lg:px-6">
      <header className="pt-4 sm:pt-6 lg:pt-8">
        <p className="text-xs font-medium uppercase tracking-widest text-accent">
          Account configuration
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-text-muted">
          Manage your business identity, receipts, preferences and account security.
        </p>
      </header>

      {/* Settings navigation */}
      <div className="relative min-w-0 border-b border-line">
        <div
          ref={tabScrollRef}
          className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div
            role="tablist"
            aria-label="Settings sections"
            className="flex w-max min-w-full gap-1"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`settings-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`settings-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-w-[112px] shrink-0 border-b-2 px-3 py-3 text-left transition-colors sm:min-w-[140px] sm:px-4 ${
                  activeTab === tab.id
                    ? 'border-accent text-text'
                    : 'border-transparent text-text-muted hover:text-text'
                }`}
              >
                <span className="block whitespace-nowrap text-sm font-medium">
                  {tab.label}
                </span>
                <span className="mt-1 hidden whitespace-nowrap text-xs text-text-muted sm:block">
                  {tab.description}
                </span>
              </button>
            ))}
          </div>
        </div>

        {canScrollTabsLeft && (
          <button
            type="button"
            onClick={scrollTabsLeft}
            aria-label="Scroll to previous settings tabs"
            className="absolute left-0 top-0 z-10 flex h-full w-9 items-center justify-center border-r border-line bg-surface text-text shadow-[8px_0_12px_rgba(0,0,0,0.08)] transition-colors hover:text-accent sm:hidden"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        {canScrollTabs && (
          <button
            type="button"
            onClick={scrollTabsRight}
            aria-label="Scroll to more settings tabs"
            className="absolute right-0 top-0 z-10 flex h-full w-9 items-center justify-center border-l border-line bg-surface text-text shadow-[-8px_0_12px_rgba(0,0,0,0.08)] transition-colors hover:text-accent sm:hidden"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      <div
        id={`settings-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`settings-tab-${activeTab}`}
        className="min-w-0 space-y-5"
      >
        {/* BUSINESS */}
        {activeTab === 'business' && (
          <>
            <div>
              <h2 className="text-base font-medium sm:text-lg">
                Business information
              </h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Manage the identity customers see on your invoices and receipts.
              </p>
            </div>

            <Card>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">Business identity</h3>
                <p className="mt-1 text-xs leading-5 text-text-muted">
                  Your business name appears on invoices, receipts and customer email notifications.
                </p>

                {!profile?.businessName && (
                  <div className="mt-4 rounded-sm border border-accent bg-accent/10 px-3 py-3 text-xs leading-5 text-accent">
                    Set a business name so your documents display your business identity instead of a fallback.
                  </div>
                )}

                <form
                  onSubmit={handleSaveBusiness}
                  className="mt-5 flex min-w-0 flex-col gap-4"
                >
                  <Input
                    id="business-name"
                    label="Business name"
                    placeholder="Acme Technologies"
                    maxLength={120}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    error={businessError ?? undefined}
                  />

                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                    <Button type="submit" loading={savingBusiness}>
                      Save changes
                    </Button>

                    {businessSuccess && (
                      <span className="text-xs text-success">
                        {businessSuccess}
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </Card>
          </>
        )}

        {/* RECEIPTS */}
        {activeTab === 'receipts' && (
          <>
            <div>
              <h2 className="text-base font-medium sm:text-lg">
                Receipt customization
              </h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Customize the appearance of receipts generated for your customers.
              </p>
            </div>

            <Card>
              <div className="min-w-0 space-y-6">
                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Brand color</h3>
                  <p className="text-xs leading-5 text-text-muted">
                    Choose a border color for your receipts.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    {PRESET_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => applyBorder(color)}
                        aria-label={`Use color ${color}`}
                        aria-pressed={borderColor.toUpperCase() === color}
                        className={`h-9 w-9 shrink-0 rounded-sm border-2 transition-transform ${
                          borderColor.toUpperCase() === color
                            ? 'scale-110 border-text'
                            : 'border-line'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}

                    <input
                      type="color"
                      value={borderColor}
                      onChange={(e) => applyBorder(e.target.value)}
                      className="h-9 w-12 shrink-0 cursor-pointer rounded-sm border border-line bg-surface"
                      aria-label="Custom border color"
                    />
                  </div>

                  <div className="w-full max-w-48">
                    <Input
                      id="border-hex"
                      label="Hex color"
                      value={hexInput}
                      maxLength={7}
                      onChange={(e) => handleHexChange(e.target.value)}
                      error={
                        HEX_REGEX.test(hexInput)
                          ? undefined
                          : 'Use a 6-digit hex, e.g. #F0B90B'
                      }
                    />
                  </div>
                </section>

                <div className="border-t border-line" />

                <section className="min-w-0 space-y-3">
                  <h3 className="text-sm font-medium">Company logo</h3>
                  <p className="text-xs leading-5 text-text-muted">
                    Add your logo to personalize your customer receipts.
                  </p>

                  <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center">
                    {logoDataUrl && (
                      <img
                        src={logoDataUrl}
                        alt="Logo preview"
                        className="h-16 w-16 shrink-0 rounded-sm border border-line bg-surface object-contain p-2"
                      />
                    )}

                    <input
                      ref={fileRef}
                      type="file"
                      accept={ACCEPTED_LOGO_TYPES.join(',')}
                      onChange={handleLogo}
                      className="block w-full min-w-0 text-xs text-text-muted file:mr-2 file:rounded-sm file:border-0 file:bg-surface file:px-3 file:py-2 file:text-xs file:text-text file:cursor-pointer hover:file:bg-surface-2 sm:max-w-sm sm:text-sm"
                    />

                    {logoDataUrl && (
                      <Button type="button" variant="ghost" onClick={removeLogo}>
                        Remove logo
                      </Button>
                    )}
                  </div>

                  <p className="text-xs leading-5 text-text-muted">
                    PNG, JPG, SVG or WebP. Maximum file size: 250KB.
                  </p>

                  {logoError && (
                    <p className="text-xs text-danger">{logoError}</p>
                  )}
                </section>

                <div className="border-t border-line" />

                <section className="min-w-0 space-y-3">
                  <h3 className="text-sm font-medium">Receipt preview</h3>

                  <div
                    className="min-w-0 rounded-md bg-surface p-3 sm:p-5"
                    style={{ border: `2px solid ${borderColor}` }}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs uppercase tracking-widest text-text-muted">
                          Payment receipt
                        </p>
                        <p className="mt-2 break-words text-base font-semibold">
                          {previewIssuerName}
                        </p>
                      </div>

                      {logoDataUrl && (
                        <img
                          src={logoDataUrl}
                          alt="Business logo"
                          className="h-10 w-10 shrink-0 object-contain sm:h-12 sm:w-12"
                        />
                      )}
                    </div>

                    <div className="mt-6 border-t border-line pt-4">
                      <p className="text-xs text-text-muted">Amount received</p>
                      <p className="mt-1 break-words font-mono text-xl font-semibold sm:text-2xl">
                        100.00 {settings.defaultCurrency}
                      </p>
                    </div>

                    <p className="mt-5 text-xs text-text-muted">
                      Thank you for your payment.
                    </p>
                  </div>
                </section>

                <div className="flex flex-col items-stretch gap-3 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    onClick={handleSaveReceipt}
                    loading={savingReceipt}
                    disabled={!isReceiptDirty || !HEX_REGEX.test(borderColor)}
                  >
                    Save receipt style
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleResetReceipt}
                    disabled={!isReceiptDirty || savingReceipt}
                  >
                    Reset
                  </Button>

                  {receiptSuccess && (
                    <span className="text-xs text-success">
                      {receiptSuccess}
                    </span>
                  )}
                </div>
              </div>
            </Card>
          </>
        )}

        {/* PREFERENCES */}
        {activeTab === 'preferences' && (
          <>
            <div>
              <h2 className="text-base font-medium sm:text-lg">Preferences</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Personalize how SafeBill looks and behaves.
              </p>
            </div>

            <Card>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">Appearance</h3>
                <p className="mt-1 text-xs leading-5 text-text-muted">
                  Choose your preferred interface theme.
                </p>

                <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm">Interface theme</p>
                    <p className="mt-1 text-xs text-text-muted">
                      Switch between dark and light mode.
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Theme"
                    className="inline-flex w-full rounded-sm bg-bg p-1 sm:w-auto"
                  >
                    {(['dark', 'light'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setTheme(option)}
                        aria-pressed={theme === option}
                        className={`flex-1 rounded-sm px-5 py-2 text-sm capitalize transition-colors sm:flex-none ${
                          theme === option
                            ? 'bg-accent text-bg'
                            : 'text-text-muted hover:text-text'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <Card>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">Invoice defaults</h3>
                <p className="mt-1 text-xs leading-5 text-text-muted">
                  These defaults are used when creating new invoices.
                </p>

                <div className="mt-5 flex min-w-0 flex-col gap-5">
                  <div className="flex min-w-0 flex-col gap-2">
                    <label
                      htmlFor="default-currency"
                      className="text-sm text-text-muted"
                    >
                      Default currency
                    </label>

                    <div
                      id="default-currency"
                      className="flex min-h-11 w-full min-w-0 items-center rounded-sm border border-line bg-surface px-3 py-2 text-text"
                    >
                      USDC
                    </div>

                    <p className="text-xs leading-5 text-text-muted">
                      USDC is currently the supported payment currency on Arc Testnet.
                    </p>
                  </div>

                  <Input
                    id="default-issuer"
                    label="Default issuer name"
                    placeholder="Acme Freelance Studio"
                    value={settings.defaultIssuerName}
                    onChange={(e) =>
                      updateSetting('defaultIssuerName', e.target.value)
                    }
                  />

                  <p className="text-xs leading-5 text-text-muted">
                    The default issuer name is used when your business name has not been configured.
                  </p>
                </div>
              </div>
            </Card>

            <Card>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">Privacy</h3>
                <p className="mt-1 text-xs leading-5 text-text-muted">
                  Control how sensitive financial information is displayed.
                </p>

                <label className="mt-5 flex cursor-pointer items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm">Hide balances by default</p>
                    <p className="mt-1 text-xs leading-5 text-text-muted">
                      Dashboard balance cards start hidden until you click Show.
                    </p>
                  </div>

                  <input
                    type="checkbox"
                    checked={settings.hideBalancesByDefault}
                    onChange={(e) =>
                      updateSetting('hideBalancesByDefault', e.target.checked)
                    }
                    className="h-5 w-5 shrink-0 cursor-pointer accent-accent"
                  />
                </label>
              </div>
            </Card>
          </>
        )}

        {/* SECURITY */}
        {activeTab === 'security' && (
          <>
            <div>
              <h2 className="text-base font-medium sm:text-lg">
                Security and session
              </h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Protect withdrawals and manage your connected wallet.
              </p>
            </div>

            <Card>
              <div className="min-w-0">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium">Transaction PIN</h3>
                    <p className="mt-1 text-xs leading-5 text-text-muted">
                      Protect withdrawals from your private balance with a six-digit PIN.
                    </p>
                  </div>

                  {!pinStatusLoading && !pinStatusError && (
                    <span
                      className={`w-fit shrink-0 rounded-sm px-2 py-1 text-xs ${
                        hasTransactionPin
                          ? 'bg-success/10 text-success'
                          : 'bg-danger/10 text-danger'
                      }`}
                    >
                      {hasTransactionPin ? 'Configured' : 'Not configured'}
                    </span>
                  )}
                </div>

                {pinStatusLoading ? (
                  <p className="mt-5 text-sm text-text-muted">
                    Checking PIN status...
                  </p>
                ) : pinStatusError ? (
                  <div className="mt-5 space-y-3">
                    <p className="text-sm leading-5 text-danger">
                      Could not verify your transaction PIN status. Try again before changing your PIN.
                    </p>

                    <Button
                      type="button"
                      variant="ghost"
                      onClick={retryPinStatus}
                    >
                      Retry
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSavePin}
                    className="mt-5 flex min-w-0 flex-col gap-4"
                  >
                    {hasTransactionPin && (
                      <Input
                        id="current-transaction-pin"
                        label="Current PIN"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={currentPin}
                        onChange={(e) =>
                          setCurrentPin(e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="Enter current PIN"
                      />
                    )}

                    <Input
                      id="new-transaction-pin"
                      label={hasTransactionPin ? 'New PIN' : 'Create PIN'}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) =>
                        setNewPin(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="Six-digit PIN"
                    />

                    <Input
                      id="confirm-transaction-pin"
                      label="Confirm PIN"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={confirmPin}
                      onChange={(e) =>
                        setConfirmPin(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="Re-enter PIN"
                    />

                    <div className="border-t border-line pt-4">
                      <Button
                        type="submit"
                        loading={savingPin}
                        disabled={savingPin || pinStatusLoading}
                      >
                        {hasTransactionPin
                          ? 'Change transaction PIN'
                          : 'Set transaction PIN'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </Card>

            <Card>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">Connected wallet</h3>
                <p className="mt-1 text-xs leading-5 text-text-muted">
                  Your connected wallet is used to access your SafeBill account.
                </p>

                <div className="mt-5 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs text-text-muted">Wallet address</p>
                    <p className="mt-2 break-all font-mono text-xs leading-5 sm:text-sm">
                      {isConnected && address ? address : 'Not connected'}
                    </p>
                  </div>

                  <span
                    className={`w-fit shrink-0 rounded-sm px-2 py-1 text-xs ${
                      isConnected
                        ? 'bg-success/10 text-success'
                        : 'bg-danger/10 text-danger'
                    }`}
                  >
                    {isConnected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
              </div>
            </Card>

            <Card>
              <div className="min-w-0">
                <h3 className="text-sm font-medium">Sign out</h3>
                <p className="mt-1 text-xs leading-5 text-text-muted">
                  Disconnect your wallet and end your current SafeBill session.
                </p>

                <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-text-muted">
                    You will need to reconnect your wallet to sign in again.
                  </p>

                  <Button
                    variant="danger"
                    onClick={handleSignOut}
                    disabled={!isConnected}
                  >
                    Sign out
                  </Button>
                </div>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
