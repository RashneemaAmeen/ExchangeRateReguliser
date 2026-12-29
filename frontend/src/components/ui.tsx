import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/format';

export function Card({ title, subtitle, actions, children, className }: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('rounded-xl border border-line/80 bg-card shadow-soft', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/60 px-5 py-4">
          <div className="flex gap-3">
            {/* Accent bar next to every section heading */}
            {title && <span aria-hidden="true" className="mt-0.5 h-5 w-1.5 shrink-0 rounded-full bg-linear-to-b from-primary to-primary/40" />}
            <div>
              {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
const variants: Record<Variant, string> = {
  primary: 'bg-primary text-white shadow-sm hover:bg-primary-hover focus-visible:outline-primary',
  secondary: 'bg-white text-primary ring-1 ring-inset ring-primary/40 hover:bg-aqua focus-visible:outline-primary',
  ghost: 'text-primary hover:bg-aqua/70 focus-visible:outline-primary',
  danger: 'bg-white text-rose-700 ring-1 ring-inset ring-rose-300 hover:bg-rose-50 focus-visible:outline-rose-500',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:outline-emerald-600',
};

export function Button({ variant = 'secondary', size = 'md', loading, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: 'sm' | 'md';
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm',
        variants[variant],
        className,
      )}
    >
      {loading && <Spinner className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'violet' | 'orange';
const tones: Record<Tone, string> = {
  neutral: 'bg-powder/70 text-ink ring-line',
  info: 'bg-aqua text-primary-hover ring-primary/25',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-rose-50 text-rose-800 ring-rose-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
  orange: 'bg-orange-50 text-orange-800 ring-orange-200',
};

export function Badge({ tone = 'neutral', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone])}>
      {children}
    </span>
  );
}

const alertTones: Record<'info' | 'warning' | 'danger' | 'success', string> = {
  info: 'border-primary/20 bg-aqua/70 text-ink',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  danger: 'border-rose-200 bg-rose-50 text-rose-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};
const alertIcons = { info: 'ℹ', warning: '⚠', danger: '✕', success: '✓' };

export function Alert({ tone, title, children, onDismiss }: {
  tone: keyof typeof alertTones;
  title?: ReactNode;
  children?: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-lg border px-4 py-3 text-sm', alertTones[tone])}>
      <span aria-hidden="true" className="mt-px font-bold">{alertIcons[tone]}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title ? 'mt-0.5' : '', 'break-words')}>{children}</div>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="self-start opacity-60 hover:opacity-100" aria-label="Dismiss">
          ✕
        </button>
      )}
    </div>
  );
}

/** Small ⓘ marker: the explanation shows on hover (and is read by screen readers), keeping screens uncluttered. */
export function Info({ text, className }: { text: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      className={cx(
        'ml-1 inline-flex h-4 w-4 shrink-0 cursor-help select-none items-center justify-center rounded-full bg-aqua align-middle text-[10px] font-bold normal-case tracking-normal text-primary ring-1 ring-inset ring-primary/20',
        className,
      )}
    >
      i
    </span>
  );
}

export function Field({ label, children, hint, info }: { label: string; children: ReactNode; hint?: ReactNode; info?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink">
        {label}
        {info && <Info text={info} />}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-ink ring-1 ring-inset ring-line placeholder:text-muted/60 focus:ring-2 focus:ring-primary focus:outline-none';

/** Segmented control (provider pickers, mode switches): light blue-grey track, aqua + teal for the selected option. */
export const segGroup = 'inline-flex flex-wrap gap-0.5 rounded-lg bg-powder/60 p-1 ring-1 ring-inset ring-line/70';
export const segItem = (active: boolean, size: 'sm' | 'md' = 'md') =>
  cx(
    'rounded-md font-medium transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
    size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
    active ? 'bg-aqua text-primary shadow-sm ring-1 ring-inset ring-primary/40' : 'text-muted hover:bg-white/70 hover:text-ink',
  );

/** Table body styles: subtle separators and a soft aqua hover. `tableBodyZebra` adds a very faint stripe. */
export const tableBody = 'divide-y divide-line/60 bg-white [&>tr]:transition-colors [&>tr:hover]:bg-aqua/45';
export const tableBodyZebra = `${tableBody} [&>tr:nth-child(even)]:bg-powder/25`;
