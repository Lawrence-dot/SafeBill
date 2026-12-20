// src/lib/wagmi.d.ts
import { wagmiConfig } from './wagmi';
declare module 'wagmi' {
  interface Register { config: typeof wagmiConfig; }
}