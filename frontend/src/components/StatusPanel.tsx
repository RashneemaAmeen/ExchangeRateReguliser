import type { ReactNode } from 'react';
import type { ApiError } from '../services/api';
import type { RatesResponse, StatusResponse } from '../types/api';
import { cx, formatDate, formatDateTime, relativeTime } from '../lib/format';
import { Alert, Badge, Info } from './ui';

const stalenessTone = { fresh: 'success', delayed: 'warning', stale: 'danger' } as const;
const stalenessLabel = { fresh: 'Current', delayed: 'Delayed (weekend/holiday)', stale: 'Stale' } as const;
/** Status card colour follows the state: current = mint, delayed = cream, stale = rose. */
const statusCard = { fresh: 'mint', delayed: 'cream', stale: 'rose' } as const;

type CardTone = 'aqua' | 'cream' | 'mint' | 'lavender' | 'powder' | 'rose';
const CARD: Record<CardTone, { card: string; icon: string }> = {
  aqua: { card: 'bg-aqua', icon: 'text-primary' },
  cream: { card: 'bg-cream', icon: 'text-amber-600' },
  mint: { card: 'bg-mint', icon: 'text-emerald-600' },
  lavender: { card: 'bg-lavender', icon: 'text-violet-600' },
  powder: { card: 'bg-powder', icon: 'text-sky-600' },
  rose: { card: 'bg-rose-50', icon: 'text-rose-600' },
};

/** 18px outline icons (no icon library needed). */
const ICONS: Record<'link' | 'calendar' | 'ok' | 'alert' | 'clock', ReactNode> = {
  link: <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 4.43M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.33-1.33" />,
  calendar: (
    <>
      <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
      <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
    </>
  ),
  ok: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.7 2.7L16 9.8" />
    </>
  ),
  alert: (
    <>
      <path d="M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4M12 17h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </>
  ),
};

function Item({ label, children, hint, tone, icon }: { label: string; children: ReactNode; hint?: string; tone: CardTone; icon: keyof typeof ICONS }) {
  const t = CARD[tone];
  return (
    <div className={cx('flex min-w-0 items-center gap-3 rounded-xl px-4 py-3 shadow-soft ring-1 ring-inset ring-white/60', t.card)}>
      <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/75 shadow-sm', t.icon)} aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          {ICONS[icon]}
        </svg>
      </span>
      <div className="min-w-0">
        <dt className="flex items-center text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
          {hint && <Info text={hint} />}
        </dt>
        <dd className="mt-0.5 truncate text-sm font-semibold text-ink">{children}</dd>
      </div>
    </div>
  );
}

/** Shows where the rates came from, how old they are, and any problems. */
export function StatusPanel({ data, status, error }: { data: RatesResponse | null; status: StatusResponse | null; error: ApiError | null }) {
  const lastSuccess = data?.lastSuccessfulFetchAt ?? status?.lastSuccessfulFetchAt ?? null;
  return (
    <div className="space-y-3">
      {error && (
        <Alert tone="danger" title={error.code === 'BACKEND_UNREACHABLE' ? 'Backend not reachable' : 'Could not load exchange rates'}>
          <p>{error.message}</p>
          {data ? (
            <p className="mt-1">The rates below are from the previous successful load ({formatDateTime(data.retrievedAt)}).</p>
          ) : (
            <p className="mt-1">
              Last successful fetch: <strong>{lastSuccess ? `${formatDateTime(lastSuccess)} (${relativeTime(lastSuccess)})` : 'none yet'}</strong>
            </p>
          )}
          {status?.providers.some((p) => p.lastError) && (
            <ul className="mt-2 list-disc pl-5 text-xs">
              {status.providers
                .filter((p) => p.lastError)
                .map((p) => (
                  <li key={p.id}>
                    {p.name} ({p.role}): {p.lastError!.message}
                  </li>
                ))}
            </ul>
          )}
        </Alert>
      )}

      {data && data.staleness.status !== 'fresh' && (
        <Alert tone={data.staleness.status === 'stale' ? 'danger' : 'warning'} title={data.staleness.status === 'stale' ? 'Stale rates' : 'Publication delayed'}>
          {data.staleness.message}
        </Alert>
      )}

      {data?.warnings.map((w) => (
        <Alert key={w} tone="warning">
          {w}
        </Alert>
      ))}

      {data && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Item label="Source" hint={data.provider.updateFrequency} tone="aqua" icon="link">
            <a href={data.provider.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              {data.provider.name}
            </a>
            {data.usedFallback && (
              <span className="ml-1.5 align-middle">
                <Badge tone="warning">fallback</Badge>
              </span>
            )}
          </Item>
          <Item label="Effective date" hint={`${data.staleness.ageHours} h since publication`} tone="cream" icon="calendar">
            {formatDate(data.effectiveDate)}
          </Item>
          <Item
            label="Status"
            tone={error ? 'rose' : statusCard[data.staleness.status]}
            icon={!error && data.staleness.status === 'fresh' ? 'ok' : 'alert'}
            hint={error ? `Last fetch failed: ${error.message}` : undefined}
          >
            {error ? <Badge tone="danger">Fetch failed</Badge> : <Badge tone={stalenessTone[data.staleness.status]}>{stalenessLabel[data.staleness.status]}</Badge>}
          </Item>
          <Item
            label="Last updated"
            hint={[
              data.servedFromCache ? `Served from server cache · ${relativeTime(data.retrievedAt)}` : `Fresh from provider · ${relativeTime(data.retrievedAt)}`,
              data.nextUpdateAt ? `Provider's next update ≈ ${formatDateTime(data.nextUpdateAt)}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            tone="powder"
            icon="clock"
          >
            {formatDateTime(lastSuccess ?? data.retrievedAt)}
          </Item>
        </dl>
      )}
    </div>
  );
}
