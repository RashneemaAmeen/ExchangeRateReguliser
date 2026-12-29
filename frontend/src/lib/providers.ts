import type { ProviderId } from '../types/api';

/** One badge colour per provider, used everywhere a provider is named (dashboard, comparison, ERP rows). */
export function providerTone(id: string): 'info' | 'violet' | 'orange' {
  return id === 'oanda' ? 'orange' : id === 'currencyapi-com' ? 'violet' : 'info';
}

export const ALL_PROVIDER_IDS: ProviderId[] = ['exchangerate-api', 'currencyapi-com', 'oanda'];

/**
 * Providers hidden from the screens. OANDA is hidden for now because it cannot be reached reliably; the backend
 * integration is unchanged. To show it again, set VITE_HIDDEN_PROVIDERS= (empty) in frontend/.env and restart.
 * ExchangeRate-API is the reference provider and cannot be hidden.
 */
const HIDDEN = new Set(
  (import.meta.env.VITE_HIDDEN_PROVIDERS ?? 'oanda')
    .split(',')
    .map((s: string) => s.trim())
    .filter((s: string) => s && s !== 'exchangerate-api'),
);

export const isVisibleProvider = (id: string): boolean => !HIDDEN.has(id);
export const PROVIDER_IDS: ProviderId[] = ALL_PROVIDER_IDS.filter(isVisibleProvider);
