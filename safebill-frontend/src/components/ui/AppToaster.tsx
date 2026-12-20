import { Toaster } from 'sonner';
import { useTheme } from '../../hooks/useTheme';

/** Global toast host. Follows the app theme (dark / light). */
export function AppToaster() {
  const { theme } = useTheme();

  return (
    <Toaster
      theme={theme}
      position="top-right"
      toastOptions={{
        style: {
          background: 'var(--surface)',
          color: 'var(--text)',
          border: '1px solid var(--line)',
        },
      }}
    />
  );
}