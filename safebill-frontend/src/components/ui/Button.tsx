import { forwardRef, type ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'ghost' | 'danger';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
}

const styles: Record<Variant, string> = {
  primary: 'app-button--primary',
  ghost: 'app-button--ghost',
  danger: 'app-button--danger',
};

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ variant = 'primary', loading, children, className = '', disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`app-button ${styles[variant]} ${className}`}
      {...rest}
    >
      {loading && <span className="app-button__spinner" aria-hidden="true" />}
      {children}
    </button>
  )
);
Button.displayName = 'Button';
