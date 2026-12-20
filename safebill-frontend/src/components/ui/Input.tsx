import { forwardRef, type InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, Props>(
  ({ label, error, id, className = '', ...rest }, ref) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm text-text-muted">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        className={`min-h-11 rounded-sm bg-surface border border-line px-3 py-2
          text-text placeholder:text-text-muted
          focus:border-accent focus:outline-none
          ${error ? 'border-danger' : ''} ${className}`}
        aria-invalid={!!error}
        {...rest}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
);
Input.displayName = 'Input';