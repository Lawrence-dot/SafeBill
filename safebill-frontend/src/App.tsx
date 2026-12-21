import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAppKitTheme } from '@reown/appkit/react';
import { wagmiConfig } from './lib/wagmi';
import { AppShell } from './components/layout/AppShell';
import { AuthGuard } from './routes/AuthGuard';
import { LandingPage } from './pages/LandingPage';
import { ConnectWalletPage } from './pages/ConnectWalletPage';
import DashboardPage from './pages/DashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { InvoicesPage } from './pages/InvoicePage';       
import { InvoiceCreatePage } from './pages/InvoiceCreatePage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { ReceiptDetailPage } from './pages/ReceiptDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { VerifyReceiptPage } from './pages/VerifyReceiptPage';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { TransactionHistoryPage } from './pages/TransactionHistoryPage';

const queryClient = new QueryClient();

function AppKitThemeBridge() {
  const { theme } = useTheme();
  const { setThemeMode } = useAppKitTheme();

  useEffect(() => {
    setThemeMode(theme === 'dark' ? 'dark' : 'light');
  }, [theme, setThemeMode]);

  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <AppKitThemeBridge />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/connect" element={<ConnectWalletPage />} />
              <Route path="/verify/:receiptNumber" element={<VerifyReceiptPage />} />

              <Route path="/app" element={<AuthGuard />}>
                <Route element={<AppShell />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="assistant" element={<AssistantPage />} />
                  <Route path="invoices" element={<InvoicesPage />} />
                  <Route path="invoices/new" element={<InvoiceCreatePage />} />
                  <Route path="invoices/:id" element={<InvoiceDetailPage />} />
                  <Route path="receipts" element={<ReceiptsPage />} />
                  <Route path="receipts/:id" element={<ReceiptDetailPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="payments" element={<TransactionHistoryPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </QueryClientProvider>
      </WagmiProvider>
    </ThemeProvider>
  );
}