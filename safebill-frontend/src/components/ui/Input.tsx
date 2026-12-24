import { forwardRef, type InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, Props>(
  ({ label, error, id, className = '', ...rest }, ref) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="app-field-label">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        className={`app-input ${error ? 'is-invalid' : ''} ${className}`}
        aria-invalid={!!error}
        {...rest}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
);
Input.displayName = 'Input';
