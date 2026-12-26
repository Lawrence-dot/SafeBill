
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAccount, useDisconnect } from 'wagmi';
import { toast } from 'sonner';
import { useProfile, useUpdateProfile } from '../hooks/useProfile';
import { useTheme } from '../hooks/useTheme';
import { loadSettings, saveSettings, type AppSettings } from '../lib/settings';
import { clearWalletSession, logoutWalletSession } from '../lib/walletAuth';
import { transactionsApi } from '../api/transactions';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { ReceiptFooterArt } from '../components/receipts/ReceiptFooterArt';
import {
  RECEIPT_FOOTER_DESIGNS,
  normalizeFooterDesign,
} from '../lib/receiptFooterDesigns';

const DEFAULT_BORDER = '#F58549';
const MAX_LOGO_BYTES = 250_000;
const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

const ACCEPTED_LOGO_TYPES = [
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
];

const PRESET_COLORS = [
  '#585123',
  '#EEC170',
  '#F2A65A',
  '#F58549',
  '#772F1A',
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
  const [footerDesign, setFooterDesign] = useState('none');
  const [footerMessage, setFooterMessage] = useState('');
  const [showPaymentBreakdown, setShowPaymentBreakdown] = useState(true);
  const [showTransactionRefs, setShowTransactionRefs] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [showMemo, setShowMemo] = useState(true);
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
    const savedFooterDesign = normalizeFooterDesign(profile.receiptFooterDesign);

    setBorderColor(savedBorder);
    setHexInput(savedBorder);
    setLogoDataUrl(savedLogo);
    setFooterDesign(savedFooterDesign);
    setFooterMessage(profile.receiptFooterMessage ?? '');
    setShowPaymentBreakdown(profile.receiptShowPaymentBreakdown !== false);
    setShowTransactionRefs(profile.receiptShowTransactionRefs !== false);
    setShowQr(profile.receiptShowQr !== false);
    setShowMemo(profile.receiptShowMemo !== false);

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
  const savedFooterDesign = normalizeFooterDesign(profile?.receiptFooterDesign);
  const savedFooterMessage = profile?.receiptFooterMessage ?? '';
  const savedShowPaymentBreakdown = profile?.receiptShowPaymentBreakdown !== false;
  const savedShowTransactionRefs = profile?.receiptShowTransactionRefs !== false;
  const savedShowQr = profile?.receiptShowQr !== false;
  const savedShowMemo = profile?.receiptShowMemo !== false;

  const isReceiptDirty =
    borderColor.toUpperCase() !== savedBorder.toUpperCase() ||
    logoDataUrl !== savedLogo ||
    footerDesign !== savedFooterDesign ||
    footerMessage.trim() !== savedFooterMessage ||
    showPaymentBreakdown !== savedShowPaymentBreakdown ||
    showTransactionRefs !== savedShowTransactionRefs ||
    showQr !== savedShowQr ||
    showMemo !== savedShowMemo;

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
    setFooterDesign(savedFooterDesign);
    setFooterMessage(savedFooterMessage);
    setShowPaymentBreakdown(savedShowPaymentBreakdown);
    setShowTransactionRefs(savedShowTransactionRefs);
    setShowQr(savedShowQr);
    setShowMemo(savedShowMemo);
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
        receiptFooterDesign: footerDesign,
        receiptFooterMessage: footerMessage.trim(),
        receiptShowPaymentBreakdown: showPaymentBreakdown,
        receiptShowTransactionRefs: showTransactionRefs,
        receiptShowQr: showQr,
        receiptShowMemo: showMemo,
      });

      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setReceiptSuccess(
        'Receipt style saved. It applies to newly generated receipts only; existing receipts keep their current style.',
      );
      toast.success(
        'Receipt style saved for newly generated receipts only. Existing receipts are unchanged.',
      );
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

  async function handleSignOut() {
    if (!window.confirm('Sign out? You will need to reconnect your wallet.')) {
      return;
    }

    await logoutWalletSession();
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
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5 overflow-x-hidden pb-6 sm:space-y-6">
      <header className="pt-1 sm:pt-2">
        <p className="app-kicker">
          Account configuration
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="app-page-subtitle max-w-2xl">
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
                Customize how your receipts look. Changes apply to newly
                generated receipts only — existing receipts keep their original
                style.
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
                          : 'Use a 6-digit hex, e.g. #F58549'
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
                  <div>
                    <h3 className="text-sm font-medium">Footer design</h3>
                    <p className="mt-1 text-xs leading-5 text-text-muted">
                      Pick one of five decorative SVG marks, or leave the footer
                      plain. The artwork uses your receipt border colour.
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Receipt footer design"
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                  >
                    {RECEIPT_FOOTER_DESIGNS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setFooterDesign(option.id)}
                        aria-pressed={footerDesign === option.id}
                        className={`flex min-w-0 cursor-pointer flex-col gap-2 rounded-[14px] border p-3 text-left transition-colors ${
                          footerDesign === option.id
                            ? 'border-accent bg-accent/10'
                            : 'border-line bg-surface hover:border-accent/50'
                        }`}
                      >
                        <span className="flex h-8 w-full items-center justify-center overflow-hidden rounded-sm bg-bg px-1">
                          {option.id === 'none' ? (
                            <span className="text-[10px] text-text-muted">
                              No artwork
                            </span>
                          ) : (
                            <ReceiptFooterArt
                              design={option.id}
                              color={borderColor}
                              className="receipt-footer-art--preview"
                            />
                          )}
                        </span>
                        <span className="text-xs font-medium">
                          {option.label}
                        </span>
                        <span className="text-[10px] leading-4 text-text-muted">
                          {option.hint}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <div className="border-t border-line" />

                <section className="min-w-0 space-y-3">
                  <h3 className="text-sm font-medium">Footer note</h3>
                  <p className="text-xs leading-5 text-text-muted">
                    Add a short closing line below the footer design. Leave it
                    empty to use only the standard receipt text.
                  </p>

                  <label htmlFor="footer-message" className="app-field-label">
                    Custom message (optional)
                  </label>
                  <textarea
                    id="footer-message"
                    rows={2}
                    maxLength={160}
                    value={footerMessage}
                    onChange={(event) => setFooterMessage(event.target.value)}
                    placeholder="Thank you for your business."
                    className="resize-y"
                  />
                  <p className="text-right text-[10px] text-text-muted">
                    {footerMessage.length}/160
                  </p>
                </section>

                <div className="border-t border-line" />

                <section className="min-w-0 space-y-3">
                  <h3 className="text-sm font-medium">What appears on the receipt</h3>
                  <p className="text-xs leading-5 text-text-muted">
                    Keep the receipt focused. These choices are saved for new
                    receipts and do not alter receipts already issued.
                  </p>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      {
                        label: 'Payment breakdown',
                        hint: 'Gross amount, relay fee and net received.',
                        checked: showPaymentBreakdown,
                        onChange: setShowPaymentBreakdown,
                      },
                      {
                        label: 'Transaction references',
                        hint: 'Transaction hashes and explorer links.',
                        checked: showTransactionRefs,
                        onChange: setShowTransactionRefs,
                      },
                      {
                        label: 'Verification QR',
                        hint: 'QR code and scan-to-verify caption.',
                        checked: showQr,
                        onChange: setShowQr,
                      },
                      {
                        label: 'Invoice memo',
                        hint: 'The “For” description on the receipt.',
                        checked: showMemo,
                        onChange: setShowMemo,
                      },
                    ].map((option) => (
                      <label
                        key={option.label}
                        className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-line bg-surface p-3.5"
                      >
                        <input
                          type="checkbox"
                          checked={option.checked}
                          onChange={(event) =>
                            option.onChange(event.target.checked)
                          }
                          className="mt-0.5 h-4 w-4 shrink-0"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium">
                            {option.label}
                          </span>
                          <span className="mt-1 block text-[10px] leading-4 text-text-muted">
                            {option.hint}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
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

                    <ReceiptFooterArt
                      design={footerDesign}
                      color={borderColor}
                      className="receipt-footer-art--preview mt-4"
                    />

                    {footerMessage.trim() && (
                      <p className="text-xs leading-5">
                        {footerMessage.trim()}
                      </p>
                    )}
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
