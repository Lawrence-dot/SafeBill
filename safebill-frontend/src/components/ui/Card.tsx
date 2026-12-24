import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: Props) {
  return (
    <div
      className={`app-card rounded-[20px] border border-line bg-surface p-6 ${className}`}
    >
      {children}
    </div>
  );
}
