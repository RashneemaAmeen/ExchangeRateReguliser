import { useState, type ReactNode } from 'react';
import { AE, BH, CN, GB, IN, KW, OM, QA, SA, TH, US, type FlagComponent } from 'country-flag-icons/react/3x2';
import type { useErpPreview } from '../../hooks/useErpPreview';
import { cx, formatDateTime } from '../../lib/format';
import { isVisibleProvider } from '../../lib/providers';
import type { ErpCountry, ScheduleState } from '../../types/api';
import { Badge, Button, Field, Info, inputClass } from '../ui';
import { Icon, type IconName } from './icons';

type ErpState = ReturnType<typeof useErpPreview>;

/* ------------------------------------------------------------------------------------------------ flags */

const FLAGS: Record<string, FlagComponent> = { AE, SA, BH, CN, IN, KW, OM, QA, TH, GB, US };

/** SVG country flag (consistent on every OS). Falls back to the ISO code if a flag is not bundled. */
export function Flag({ code, name, className }: { code: string; name: string; className?: string }) {
  const F = FLAGS[code];
  if (!F) {
    return <span className={cx('inline-flex items-center justify-center rounded-sm bg-powder font-mono text-[9px] font-bold text-muted', className)}>{code}</span>;
  }
  return <F title={name} className={cx('rounded-[3px] shadow-sm ring-1 ring-black/10', className)} />;
}

/* ------------------------------------------------------------------------------------------------ header */

export function SimulationBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-lavender px-2 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
      <Icon name="flask" className="h-3.5 w-3.5" />
      Simulation
    </span>
  );
}

/* ------------------------------------------------------------------------------------------------ summary cards */

const TINT = {
  lavender: { card: 'bg-lavender', icon: 'text-violet-600' },
  aqua: { card: 'bg-aqua', icon: 'text-primary' },
  cream: { card: 'bg-cream', icon: 'text-amber-600' },
  mint: { card: 'bg-mint', icon: 'text-emerald-600' },
  powder: { card: 'bg-powder', icon: 'text-sky-600' },
  rose: { card: 'bg-rose-50', icon: 'text-rose-600' },
} as const;

function TintCard({ tint, icon, label, value, sub, action, info }: {
  tint: keyof typeof TINT;
  icon: IconName;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
  info?: string;
}) {
  const t = TINT[tint];
  return (
    <div className={cx('flex h-full min-w-0 items-start gap-3 rounded-xl px-4 py-3 shadow-soft ring-1 ring-inset ring-white/60', t.card)}>
      <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/75 shadow-sm', t.icon)}>
        <Icon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
          {info && <Info text={info} />}
        </p>
        <div className="mt-0.5 text-sm font-semibold text-ink">{value}</div>
        {sub && <div className="mt-0.5 truncate text-xs text-muted">{sub}</div>}
        {action && <div className="mt-1.5">{action}</div>}
      </div>
    </div>
  );
}

const RUN_STATUS: Record<NonNullable<ScheduleState['lastRun']>['status'], { label: string; tone: 'info' | 'success' | 'warning' | 'danger' }> = {
  running: { label: 'Running', tone: 'info' },
  success: { label: 'Completed', tone: 'success' },
  partial: { label: 'Partly updated', tone: 'warning' },
  retrying: { label: 'Failed, will retry', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
};
/**
 * The last run as the screen shows it: providers hidden from the frontend (VITE_HIDDEN_PROVIDERS, e.g. OANDA)
 * are left out, so a failure of a hidden provider alone does not turn a good run into "Partly updated".
 * Failures of visible providers or countries are still shown.
 */
function visibleRun(run: ScheduleState['lastRun']): ScheduleState['lastRun'] {
  if (!run) return null;
  const providers = run.providers.filter((p) => isVisibleProvider(p.id));
  const countries = run.countries.filter((c) => isVisibleProvider(c.providerId));
  if (providers.length === run.providers.length || run.status !== 'partial') return { ...run, providers, countries };
  const ok = providers.length > 0 && providers.every((p) => p.ok) && countries.every((c) => !c.error);
  if (!ok) return { ...run, providers, countries };
  const updated = countries.reduce((n, c) => n + c.updated, 0);
  return {
    ...run,
    providers,
    countries,
    status: 'success',
    message: `Rates updated from ${providers.map((p) => p.label).join(' and ')} (${updated} rate(s) changed).`,
  };
}

const TRIGGER = { schedule: 'scheduled run', retry: 'automatic retry', manual: 'run manually', startup: 'initial load at startup' } as const;

/** Access mode · Automatic update · Last synchronisation · Next scheduled update. All values come from the backend. */
export function SummaryCards({ erp }: { erp: ErpState }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [details, setDetails] = useState(false);
  const info = erp.session;
  const s = erp.schedule;
  const last = visibleRun(s?.lastRun ?? null);
  const st = last ? RUN_STATUS[last.status] : null;
  const scheduleProviders = s?.providers.filter((p) => isVisibleProvider(p.id)) ?? [];
  const zone = s?.timeZone === 'Asia/Dubai' ? 'UAE time' : s?.timeZone;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Access mode */}
        <TintCard
          tint="lavender"
          icon={info?.session ? 'editor' : 'shield'}
          label="Access mode"
          value={info?.session ? 'Rate editor' : 'Read-only'}
          sub={
            info?.session
              ? `Editing as ${info.session.name}`
              : info?.editorConfigured
                ? `Only ${info.editorName} can edit`
                : 'Manual editing is turned off'
          }
          action={
            info?.session ? (
              <Button size="sm" onClick={() => void erp.logout()}>
                Sign out
              </Button>
            ) : info?.editorConfigured && !loginOpen ? (
              <Button size="sm" onClick={() => setLoginOpen(true)}>
                Sign in as rate editor
              </Button>
            ) : undefined
          }
        />

        {/* 2. Automatic update */}
        <TintCard
          tint="aqua"
          icon="refresh"
          label="Automatic update"
          info={
            s
              ? `Latest rates are validated and become effective for all countries. No approval is needed; manual overrides are left unchanged. A rate that moves more than the deviation limit, or stale data, is held. If a provider is down it retries every ${s.retryMinutes} min, up to ${s.maxAttempts} attempts. Runs only while the POC server is running.`
              : undefined
          }
          value={s ? (s.enabled ? `Daily at ${s.time}` : 'Turned off') : '—'}
          sub={s ? `${zone} · ${scheduleProviders.map((p) => p.label).join(', ')}` : undefined}
          action={
            erp.isEditor ? (
              <Button size="sm" onClick={() => void erp.runNow()} loading={erp.busy === 'runNow' || s?.running} title="Fetch and apply rates for all countries now">
                Run update now
              </Button>
            ) : undefined
          }
        />

        {/* 3. Last synchronisation */}
        <TintCard
          tint="cream"
          icon="clock"
          label="Last synchronisation"
          value={last ? formatDateTime(last.finishedAt ?? last.startedAt) : 'Not run yet'}
          sub={
            st ? (
              <span className="inline-flex items-center gap-1.5">
                <Badge tone={st.tone}>{st.label}</Badge>
                <span className="truncate">{TRIGGER[last!.trigger]}</span>
              </span>
            ) : undefined
          }
          action={
            last ? (
              <Button size="sm" variant="ghost" onClick={() => setDetails((v) => !v)} aria-expanded={details}>
                {details ? 'Hide details' : 'Details'}
              </Button>
            ) : undefined
          }
        />

        {/* 4. Next scheduled update */}
        <TintCard
          tint="mint"
          icon="calendar"
          label="Next scheduled update"
          value={s?.enabled && s.nextRunAt ? formatDateTime(s.nextRunAt) : '—'}
          sub={!s ? undefined : !s.enabled ? 'Automatic update is off' : last?.status === 'retrying' ? 'Retry after a failed attempt' : zone}
        />
      </div>

      {loginOpen && info && !info.session && (
        <form
          className="flex flex-wrap items-end gap-2 rounded-xl bg-lavender/60 px-4 py-3 ring-1 ring-inset ring-violet-200/70"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await erp.login(passcode)) {
              setPasscode('');
              setLoginOpen(false);
            }
          }}
        >
          <Field label={`Passcode for ${info.editorName}`}>
            <input
              id="editor-passcode"
              type="password"
              autoComplete="current-password"
              className={inputClass}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              autoFocus
            />
          </Field>
          <Button type="submit" variant="primary" loading={erp.busy === 'login'} disabled={!passcode}>
            Sign in
          </Button>
          <Button onClick={() => setLoginOpen(false)}>Cancel</Button>
        </form>
      )}

      {details && last && (
        <div className="space-y-2 rounded-xl bg-cream/60 px-4 py-3 text-sm ring-1 ring-inset ring-amber-200/60">
          <p className={cx(last.status === 'failed' ? 'text-rose-800' : last.status === 'retrying' ? 'text-amber-800' : 'text-ink')}>
            {last.message}
            {last.attempt > 1 && <span className="text-muted"> · attempt {last.attempt}</span>}
          </p>
          {last.countries.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {last.countries.map((c) => (
                <li
                  key={`${c.providerId}-${c.countryCode}`}
                  title={c.error ?? `${c.providerName}: ${c.updated} updated · ${c.unchanged} unchanged · ${c.keptOverride} manual kept · ${c.held} held`}
                  className={cx(
                    'rounded-md px-2 py-0.5 font-mono text-xs ring-1 ring-inset',
                    c.error ? 'bg-rose-50 text-rose-800 ring-rose-200' : c.held ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-white text-ink ring-line',
                  )}
                >
                  {scheduleProviders.length > 1 && <span className="text-muted/70">{c.providerName.slice(0, 4)} </span>}
                  {c.baseCurrency} {c.error ? '✕' : `↻${c.updated}`}
                  {c.held > 0 && ` ⚠${c.held}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ country sidebar */

export function CountryNav({ countries, summary, selected, onSelect }: {
  countries: ErpCountry[];
  summary: { countryCode: string; overrides: number; held: number }[];
  selected: string | null;
  onSelect: (code: string) => void;
}) {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  // Presentation-only filter; the order and the list itself come from the backend unchanged.
  const shown = countries.filter(
    (c) => !term || c.name.toLowerCase().includes(term) || c.code.toLowerCase().includes(term) || c.baseCurrency.toLowerCase().includes(term),
  );

  return (
    <nav aria-label="Branch countries" className="self-start rounded-xl border border-line/80 bg-card p-2 shadow-soft">
      <div className="flex items-center gap-2 px-2 pb-2 pt-1">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-aqua text-primary">
          <Icon name="globe" className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold text-ink">Branch Countries</h3>
        <span className="ml-auto text-xs text-muted">{countries.length}</span>
      </div>
      <label className="relative mx-1 mb-2 block">
        <span className="sr-only">Search countries</span>
        <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        <input
          id="erp-country-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search country or currency"
          className={cx(inputClass, 'py-1.5 pl-8 text-xs')}
        />
      </label>
      <ul className="space-y-0.5">
        {shown.map((c) => {
          const active = c.code === selected;
          const s = summary.find((x) => x.countryCode === c.code);
          return (
            <li key={c.code}>
              <button
                type="button"
                onClick={() => onSelect(c.code)}
                aria-current={active ? 'true' : undefined}
                className={cx(
                  'relative flex w-full items-center gap-2.5 rounded-lg py-2 pl-3 pr-2 text-left transition',
                  active ? 'bg-aqua text-primary-hover' : 'text-ink hover:bg-powder/50',
                )}
              >
                {active && <span aria-hidden="true" className="absolute bottom-1.5 left-0 top-1.5 w-1 rounded-full bg-primary" />}
                <Flag code={c.code} name={c.name} className="h-4 w-6 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className={cx('block truncate text-sm leading-tight', active ? 'font-semibold' : 'font-medium')}>{c.name}</span>
                  <span className={cx('block font-mono text-[11px]', active ? 'text-primary/80' : 'text-muted')}>{c.baseCurrency}</span>
                </span>
                {s && (s.overrides > 0 || s.held > 0) && (
                  <span className="flex shrink-0 flex-col items-end gap-0.5 text-[10px] font-semibold">
                    {s.overrides > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-amber-800">{s.overrides} manual</span>}
                    {s.held > 0 && <span className="rounded-full bg-rose-100 px-1.5 text-rose-800">{s.held} held</span>}
                  </span>
                )}
                {active && <Icon name="chevron" className="h-4 w-4 text-primary" />}
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-3 py-4 text-center text-xs text-muted">No country matches “{q}”.</li>}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------------------------------------ country overview */

function MiniTile({ tint, icon, label, value }: { tint: keyof typeof TINT; icon: IconName; label: string; value: ReactNode }) {
  const t = TINT[tint];
  return (
    <div className={cx('flex min-w-[9.5rem] items-center gap-2.5 rounded-lg px-3 py-2 ring-1 ring-inset ring-white/60', t.card)}>
      <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/75', t.icon)}>
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted">{label}</p>
        <p className="truncate text-sm font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}

export function CountryOverview({ country, currencyName, counts, providerLabel }: {
  country: ErpCountry;
  currencyName: string;
  counts: { automatic: number; manual: number; held: number };
  providerLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line/80 bg-card px-4 py-3 shadow-soft">
      <div className="flex min-w-0 items-center gap-3">
        <span className="rounded-xl bg-aqua p-2.5 ring-1 ring-inset ring-primary/15">
          <Flag code={country.code} name={country.name} className="block h-7 w-10" />
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold leading-tight text-ink">{country.name}</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="font-mono text-lg font-bold text-primary">{country.baseCurrency}</span>
            <span className="text-sm text-ink">{currencyName}</span>
          </p>
          <p className="text-xs text-muted">
            1 USD = ? {country.baseCurrency} · applies to all {country.name} branches
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <MiniTile tint="mint" icon="refresh" label="Automatic rates" value={counts.automatic} />
        <MiniTile tint="cream" icon="edit" label="Manual overrides" value={counts.manual} />
        <MiniTile tint="powder" icon="link" label="Rate provider" value={providerLabel} />
        {counts.held > 0 && <MiniTile tint="rose" icon="alert" label="Held updates" value={counts.held} />}
      </div>
    </div>
  );
}
