import type { ComparisonResponse, ComparisonRow, ComparisonSide, DifferenceStatus, RowDifference } from '../types/api';
import { cx, formatDateTime, groupDigits } from '../lib/format';
import { providerTone } from '../lib/providers';
import { Alert, Badge, Info, Spinner, tableBodyZebra } from './ui';

const CELL: Record<DifferenceStatus, string> = {
  ALIGNED: 'text-ink',
  MINOR_DIFFERENCE: 'bg-amber-50 text-amber-900',
  LARGE_DIFFERENCE: 'bg-rose-50 font-semibold text-rose-800',
  MISSING: 'text-muted/70',
  UNAVAILABLE: 'text-muted/70',
  NO_REFERENCE: 'text-muted/70',
};
const WORD: Record<DifferenceStatus, string> = {
  ALIGNED: 'Aligned',
  MINOR_DIFFERENCE: 'Minor difference',
  LARGE_DIFFERENCE: 'Large difference',
  MISSING: 'Not available from this provider',
  UNAVAILABLE: 'Provider unavailable',
  NO_REFERENCE: 'ExchangeRate-API (the reference) is unavailable',
};

function SideInfo({ side }: { side: ComparisonSide }) {
  const detail = side.ok
    ? `${side.reference ? 'Reference for the % difference. ' : ''}Rate type: ${side.rateLabel}. Effective date: ${side.effectiveDate}. Published: ${side.publishedAt ? formatDateTime(side.publishedAt) : 'not provided'}. Retrieved: ${formatDateTime(side.retrievedAt)}${side.servedFromCache ? ' (cached)' : ''}.`
    : side.error?.message ?? 'Unavailable.';
  return (
    <div className={cx('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-sm', side.ok ? 'border-line bg-powder/40' : 'border-rose-200 bg-rose-50')}>
      <Badge tone={providerTone(side.id)}>{side.label}</Badge>
      {side.ok ? (
        <>
          <span className="font-medium text-ink">{side.effectiveDate}</span>
        </>
      ) : (
        <span className="font-medium text-rose-800">Unavailable</span>
      )}
      <Info text={detail} />
    </div>
  );
}

function Diff({ d }: { d: RowDifference | undefined }) {
  if (!d || d.percent === null) {
    return (
      <span className="text-muted/70" title={d ? WORD[d.status] : undefined}>
        {d?.status === 'UNAVAILABLE' ? 'n/a' : '—'}
      </span>
    );
  }
  const n = Number(d.percent);
  return (
    <span title={WORD[d.status]} className="whitespace-nowrap">
      <span className="font-mono">
        {n > 0 ? '+' : ''}
        {d.percent}%
      </span>
      <span className="ml-1 text-xs text-muted">{d.direction === 'HIGHER' ? 'higher' : d.direction === 'LOWER' ? 'lower' : 'equal'}</span>
    </span>
  );
}

/** Side-by-side table for Compare All Providers. ExchangeRate-API is the reference for the % differences. Read-only. */
export function ComparisonTable({ data, loading, error, search }: {
  data: ComparisonResponse | null;
  loading: boolean;
  error: string | null;
  search: string;
}) {
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted">
        <Spinner /> Loading all providers…
      </div>
    );
  }
  const others = data.providers.filter((p) => !p.reference);
  const q = search.trim().toLowerCase();
  const rows: ComparisonRow[] = data.rows.filter((r) => !q || r.currencyCode.toLowerCase().includes(q) || r.currencyName.toLowerCase().includes(q));
  const th = 'px-3 py-2.5';
  const unavailable = (s: ComparisonSide) => !s.ok;

  return (
    <div className={cx('space-y-3', loading && 'opacity-60')}>
      <div className={cx('grid gap-2.5', data.providers.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2')}>
        {data.providers.map((p) => (
          <SideInfo key={p.id} side={p} />
        ))}
      </div>

      {data.warnings.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.warnings.map((w) => (
            <span key={w.kind} className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 ring-1 ring-inset ring-amber-200">
              ⚠ {w.kind === 'DATES' ? 'Providers’ dates differ' : 'Rate types differ'}
              <Info text={w.message} />
            </span>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="min-w-full divide-y divide-line text-sm">
          <thead className="bg-thead text-left text-xs font-semibold uppercase tracking-wide text-ink/70">
            <tr>
              <th className={th}>Code</th>
              <th className={th}>Currency</th>
              {data.providers.map((s) => (
                <th key={s.id} className={cx(th, 'text-right')}>
                  {s.label}
                </th>
              ))}
              {others.map((s) => (
                <th key={s.id} className={cx(th, 'text-right')}>
                  {s.label} diff %
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={tableBodyZebra}>
            {rows.length === 0 && (
              <tr>
                <td colSpan={2 + data.providers.length + others.length} className="px-4 py-8 text-center text-muted">
                  No currencies match “{search}”.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.currencyCode}>
                <td className="px-3 py-2.5 font-mono font-semibold">{r.currencyCode}</td>
                <td className="px-3 py-2.5 text-ink">{r.currencyName}</td>
                {data.providers.map((s) => (
                  <td key={s.id} className="tabular px-3 py-2.5 text-right font-mono">
                    {r.rates[s.id] ? groupDigits(r.rates[s.id]!) : <span className="text-muted/70" title={unavailable(s) ? 'Provider unavailable' : 'Not available from this provider'}>{unavailable(s) ? 'n/a' : '—'}</span>}
                  </td>
                ))}
                {others.map((s) => (
                  <td key={s.id} className={cx('tabular px-3 py-2.5 text-right', CELL[r.differences[s.id]?.status ?? 'MISSING'])}>
                    <Diff d={r.differences[s.id]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-center text-xs text-muted">
        Amber over {data.thresholds.alignedPercent}% · red over {data.thresholds.reviewPercent}%
        <Info text={`${data.direction} Difference = ${data.formula}. Comparing never changes ERP rates.`} />
      </p>
    </div>
  );
}
