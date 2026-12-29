import type { ExchangeRate } from '../types/api';
import { cx, groupDigits } from '../lib/format';
import { Badge, Button, Info, Spinner, tableBodyZebra } from './ui';

interface Props {
  rates: ExchangeRate[];
  target: string;
  effectiveDate: string;
  sourceName: string;
  unsupported: string[];
  search: string;
  loading: boolean;
  defaults: string[];
  onRemove: (code: string) => void;
  onHistory: (code: string) => void;
  historyCode: string | null;
}

export function RatesTable(p: Props) {
  const q = p.search.trim().toLowerCase();
  const rows = q ? p.rates.filter((r) => r.currencyCode.toLowerCase().includes(q) || r.currencyName.toLowerCase().includes(q)) : p.rates;

  return (
    <div className="space-y-3">
      {p.unsupported.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>Not available from this provider:</span>
          {p.unsupported.map((c) => (
            <span key={c} className="inline-flex items-center gap-1">
              <Badge tone="danger">{c}</Badge>
              <button className="text-xs text-muted/70 hover:text-ink" onClick={() => p.onRemove(c)} aria-label={`Remove ${c}`}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative overflow-x-auto rounded-lg border border-line">
        {p.loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60">
            <Spinner className="h-6 w-6 text-primary" />
          </div>
        )}
        <table className="min-w-full divide-y divide-line text-sm">
          <thead className="bg-thead text-left text-xs font-semibold uppercase tracking-wide text-ink/70">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Currency</th>
              <th className="px-4 py-3 text-right">
                Rate <span className="normal-case text-muted/70">(1 unit = {p.target})</span>
              </th>
              <th className="px-4 py-3 text-right">
                Inverse <span className="normal-case text-muted/70">(1 {p.target} =)</span>
              </th>
              <th className="px-4 py-3">Rate date</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={tableBodyZebra}>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  {p.rates.length === 0 ? 'No rates loaded.' : `No currencies match “${p.search}”.`}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.currencyCode} className={cx(p.historyCode === r.currencyCode && 'bg-aqua/70!')}>
                <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-ink">
                  {r.currencyCode}
                  {p.defaults.includes(r.currencyCode) && <span className="ml-1 text-xs font-normal text-muted/70">•</span>}
                </td>
                <td className="px-4 py-3 text-ink">{r.currencyName}</td>
                <td className="tabular whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-ink" title={r.direction}>
                  {groupDigits(r.rate)}
                </td>
                <td className="tabular whitespace-nowrap px-4 py-3 text-right font-mono text-muted">
                  {groupDigits(r.inverseRate)} {r.currencyCode}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{p.effectiveDate}</td>
                <td className="px-4 py-3 text-xs text-muted">{p.sourceName}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <Button size="sm" variant="ghost" onClick={() => p.onHistory(r.currencyCode)}>
                    History
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => p.onRemove(r.currencyCode)} aria-label={`Remove ${r.currencyCode}`}>
                    ✕
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-center text-xs text-muted">
        1 unit of currency = rate in {p.target}
        <Info text="“Inverse” is the provider’s published quote. Rates are rounded half-up for display; the server uses exact decimal arithmetic. • = default currency." />
      </p>
    </div>
  );
}
