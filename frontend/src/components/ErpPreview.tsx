import { useEffect, useState, type ReactNode } from 'react';
import { erpApi } from '../services/api';
import type { AuditEvent, EffectiveRate, ProviderId, ProviderOption, RateHistoryEntry } from '../types/api';
import type { useErpPreview } from '../hooks/useErpPreview';
import { cx, formatDateTime, groupDigits } from '../lib/format';
import { Alert, Badge, Button, Card, Field, Info, inputClass, segGroup, segItem, tableBody } from './ui';
import { CountryNav, CountryOverview, SimulationBadge, SummaryCards } from './erp/ErpWidgets';
import { Icon } from './erp/icons';

function currencyLabel(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'currency' }).of(code) ?? code;
  } catch {
    return code;
  }
}

const signed = (p: string | null) => (p === null ? null : `${Number(p) > 0 ? '+' : ''}${p}%`);

export type ErpState = ReturnType<typeof useErpPreview>;

/**
 * ERP Integration page body. State (provider, country) and data (the useErpPreview hook) are owned by App,
 * so switching pages keeps the selection and does not refetch.
 */
export function ErpPreview({ erp, provider, onProviderChange, providerOptions, countryCode, onCountryChange }: {
  erp: ErpState;
  provider: ProviderId;
  onProviderChange: (p: ProviderId) => void;
  providerOptions: ProviderOption[];
  countryCode: string | null;
  onCountryChange: (code: string) => void;
}) {
  const setCountryCode = onCountryChange;
  const data = erp.data;
  const selectedCountry = countryCode ?? data?.defaultCountry ?? null;
  const country = data?.countries.find((c) => c.code === selectedCountry);
  const providerLabel = providerOptions.find((o) => o.id === provider)?.label ?? provider;

  const [editFor, setEditFor] = useState<EffectiveRate | null>(null);
  const [historyFor, setHistoryFor] = useState<EffectiveRate | null>(null);
  const [showAudit, setShowAudit] = useState(false);
  const [sql, setSql] = useState<string | null>(null);

  const rates = data?.rates ?? [];
  const counts = {
    automatic: rates.filter((r) => r.rate && r.rateType === 'AUTOMATIC').length,
    manual: rates.filter((r) => r.rateType === 'MANUAL_OVERRIDE').length,
    held: rates.filter((r) => r.held).length,
  };

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          Branches Exchange Rate <SimulationBadge />
        </span>
      }
      subtitle="Updated automatically · applies to all branches · simulation only"
      actions={
        <>
          <div className="mr-2 flex items-center gap-2" role="radiogroup" aria-label="Effective ERP rate provider">
            <span className="text-xs font-medium text-muted">Effective rates from</span>
            <div className={segGroup}>
              {providerOptions.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={provider === o.id}
                  onClick={() => onProviderChange(o.id)}
                  className={segItem(provider === o.id, 'sm')}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <Button size="sm" onClick={async () => setSql(await erpApi.sql(provider, selectedCountry ?? undefined))} disabled={!selectedCountry}>
            <Icon name="code" className="h-3.5 w-3.5" />
            View SQL preview
          </Button>
          <Button size="sm" onClick={() => setShowAudit((v) => !v)} aria-expanded={showAudit}>
            <Icon name="clipboard" className="h-3.5 w-3.5" />
            {showAudit ? 'Hide audit log' : 'Audit log'}
          </Button>
          {erp.isEditor && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void erp.reset()}
              loading={erp.busy === 'reset'}
              title="Removes all overrides and history in this simulation, then reloads fresh rates"
            >
              Clear simulation
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <SummaryCards erp={erp} />

        {providerOptions.find((o) => o.id === provider && !o.configured) && (
          <Alert tone="warning" title={`${providerLabel}: API key not set up`} />
        )}

        {erp.error && (
          <Alert tone="danger" onDismiss={erp.clearError}>
            {erp.error}
          </Alert>
        )}
        {erp.message && (
          <Alert tone="success" onDismiss={erp.clearMessage}>
            {erp.message}
          </Alert>
        )}

        <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
          <CountryNav
            countries={data?.countries ?? []}
            summary={data?.countrySummary ?? []}
            selected={selectedCountry}
            onSelect={setCountryCode}
          />

          <div className="min-w-0 space-y-4">
            {country ? (
              <>
                <CountryOverview country={country} currencyName={currencyLabel(country.baseCurrency)} counts={counts} providerLabel={providerLabel} />

                {showAudit && <AuditPanel provider={provider} country={country.code} refreshKey={data} />}

                <div className="overflow-x-auto rounded-xl border border-line/80 bg-card shadow-soft">
                  <table className="min-w-full divide-y divide-line text-sm">
                    <thead className="bg-thead text-left text-xs font-semibold uppercase tracking-wide text-ink/70">
                      <tr>
                        <th className="px-3 py-3">Code</th>
                        <th className="px-3 py-3">Currency</th>
                        <th className="px-3 py-3 text-right">Exchange Rate ({country.baseCurrency})</th>
                        <th className="px-3 py-3">Effective Date</th>
                        <th className="px-3 py-3">Rate Type</th>
                        <th className="px-3 py-3">Last Updated</th>
                        <th className="px-3 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className={tableBody}>
                      {rates.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center text-muted">
                            No rates yet for {country.name} from {providerLabel}. They appear after the next automatic update
                            {erp.isEditor ? ' – or use “Run update now”.' : '.'}
                          </td>
                        </tr>
                      )}
                      {rates.map((r, i) => (
                        <RateRow
                          key={r.currencyCode}
                          r={r}
                          stripe={i % 2 === 1}
                          isEditor={erp.isEditor}
                          busy={erp.busy}
                          onEdit={() => setEditFor(r)}
                          onResume={() => void erp.resume(r.currencyCode)}
                          onAccept={() => void erp.accept(r.currencyCode)}
                          onHistory={() => setHistoryFor(r)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted">Loading countries…</p>
            )}
          </div>
        </div>
      </div>

      {editFor && (
        <EditDialog
          record={editFor}
          busy={erp.busy === `override:${editFor.currencyCode}`}
          onCancel={() => setEditFor(null)}
          onSubmit={async (rate, reason) => {
            if (await erp.override(editFor.currencyCode, rate, reason)) setEditFor(null);
          }}
        />
      )}
      {historyFor && <HistoryDialog record={historyFor} provider={provider} onClose={() => setHistoryFor(null)} />}
      {sql !== null && <SqlDialog sql={sql} onClose={() => setSql(null)} />}
    </Card>
  );
}

function RateRow({ r, stripe, isEditor, busy, onEdit, onResume, onAccept, onHistory }: {
  r: EffectiveRate;
  /** Very light alternate-row background (not applied over the manual / held tints). */
  stripe: boolean;
  isEditor: boolean;
  busy: string | null;
  onEdit: () => void;
  onResume: () => void;
  onAccept: () => void;
  onHistory: () => void;
}) {
  const manual = r.rateType === 'MANUAL_OVERRIDE';
  return (
    <tr className={cx('align-middle', manual ? 'bg-amber-50/60' : r.held ? 'bg-rose-50/40' : stripe && 'bg-powder/25')}>
      <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold">{r.currencyCode}</td>
      <td className="px-3 py-2.5 text-ink">{r.currencyName}</td>
      <td
        className="tabular whitespace-nowrap px-3 py-2.5 text-right font-mono"
        title={
          r.rate
            ? `1 ${r.currencyCode} = ${r.rate} ${r.baseCurrency}${!manual && r.changePercent ? ` · change at last update ${signed(r.changePercent)}` : ''} · source: ${manual ? 'manual rate' : r.source}`
            : undefined
        }
      >
        <span className={cx('font-semibold', manual && 'text-amber-800')}>{r.rate ? groupDigits(r.rate) : '—'}</span>
        {manual && (
        <Info
          text={[
            r.rate ? `1 ${r.currencyCode} = ${r.rate} ${r.baseCurrency}.` : 'No rate yet.',
            manual && r.override ? `Was ${r.override.previousRate ?? '—'} before the manual override.` : null,
            manual && r.latestApi ? `Latest API rate: ${r.latestApi.rate}.` : null,
            !manual && r.changePercent ? `Change at the last update: ${signed(r.changePercent)}.` : null,
          ]
            .filter(Boolean)
            .join(' ')}
        />
        )}
        {r.held && (
          <span className="ml-2 inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 font-sans text-xs font-medium text-rose-800 ring-1 ring-inset ring-rose-200">
            Update held
            <Info text={`API rate ${r.held.apiRate} (${signed(r.held.deviationPercent)}). ${r.held.reason}`} />
          </span>
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5">{r.effectiveDate ?? '—'}</td>
      <td className="whitespace-nowrap px-3 py-2.5">
        {manual ? <Badge tone="warning">Manual override</Badge> : <Badge tone="success">Automatic</Badge>}
        {manual && r.override && <Info text={`“${r.override.reason}” – by ${r.override.by}`} />}
        {r.warnings.length > 0 && <Info text={r.warnings.join(' ')} className="bg-amber-100 text-amber-800" />}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted" title={r.updatedBy ? `by ${r.updatedBy}` : undefined}>
        {r.updatedAt ? formatDateTime(r.updatedAt) : '—'}
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right">
        <div className="flex items-center justify-end gap-1">

          {isEditor && r.held && !manual && (
            <Button size="sm" variant="success" onClick={onAccept} loading={busy === `accept:${r.currencyCode}`} title="Make the held API rate effective">
              Accept API rate
            </Button>
          )}
          {isEditor && (
            <Button size="sm" onClick={onEdit} title="Set a manual rate for this currency only">
              Edit
            </Button>
          )}
          {isEditor && manual && (
            <Button size="sm" variant="primary" onClick={onResume} loading={busy === `resume:${r.currencyCode}`} title="Remove the override and go back to automatic updates">
              Resume Auto Update
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onHistory} title="Rate history">
            History
          </Button>
        </div>
      </td>
    </tr>
  );
}

function AuditPanel({ provider, country, refreshKey }: { provider: ProviderId; country: string; refreshKey: unknown }) {
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  useEffect(() => {
    let alive = true;
    erpApi
      .audit(provider, country)
      .then((r) => alive && setEvents(r.events))
      .catch(() => alive && setEvents([]));
    return () => {
      alive = false;
    };
  }, [provider, country, refreshKey]);

  const label: Record<AuditEvent['action'], string> = {
    RATE_UPDATED: 'Updated automatically',
    UPDATE_HELD: 'Automatic update held',
    MANUAL_OVERRIDE: 'Manual override',
    OVERRIDE_REMOVED: 'Auto update resumed',
    API_RATE_ACCEPTED: 'Held API rate accepted',
    SIMULATION_RESET: 'Simulation cleared',
  };
  return (
    <div className="rounded-lg border border-line">
      <p className="border-b border-line bg-powder/40 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Audit log · latest first
      </p>
      <div className="max-h-72 overflow-auto">
        {events === null ? (
          <p className="px-3 py-4 text-sm text-muted">Loading…</p>
        ) : events.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted">No changes recorded yet.</p>
        ) : (
          <table className="min-w-full text-xs">
            <tbody className={tableBody}>
              {events.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDateTime(e.at)}</td>
                  <td className="px-3 py-2 font-medium text-ink">{label[e.action]}</td>
                  <td className="px-3 py-2 font-mono">{e.currencyCode ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-muted">
                    {e.previousRate ?? '—'} → {e.newRate ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-muted">{e.user}</td>
                  <td className="px-3 py-2 text-muted">{e.reason ? `“${e.reason}”` : e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line/60 px-5 py-3">
          <h3 className="font-semibold text-ink">{title}</h3>
          <button className="text-muted/70 hover:text-ink" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function EditDialog({ record, busy, onCancel, onSubmit }: {
  record: EffectiveRate;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (rate: string, reason: string) => void;
}) {
  const [rate, setRate] = useState(record.rate ?? record.latestApi?.rate ?? '');
  const [reason, setReason] = useState('');
  const valid = /^\d{1,15}(\.\d{1,12})?$/.test(rate.trim()) && !/^0+(\.0+)?$/.test(rate.trim()) && reason.trim().length >= 3;
  return (
    <Modal title={`Edit rate – ${record.currencyCode} → ${record.baseCurrency} (${record.countryName})`} onClose={onCancel}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit(rate.trim(), reason.trim());
        }}
      >
        <Alert tone="warning">
          This changes {record.currencyCode} only, for all {record.countryName} branches. It becomes a manual override: automatic updates
          will not change it until you choose Resume Auto Update. Current rate:{' '}
          <strong className="font-mono">{record.rate ?? '—'}</strong>
          {record.latestApi && (
            <>
              {' '}
              · latest API rate: <strong className="font-mono">{record.latestApi.rate}</strong>
            </>
          )}
        </Alert>
        <Field label={`New rate (1 ${record.currencyCode} = ? ${record.baseCurrency})`}>
          <input id="edit-rate" className={inputClass + ' font-mono'} value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" autoFocus />
        </Field>
        <Field label="Reason" hint="Recorded in the audit log, e.g. “Bank contract rate – Emirates NBD deal #123”">
          <input id="edit-reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!valid} loading={busy}>
            Save manual rate
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function HistoryDialog({ record, provider, onClose }: { record: EffectiveRate; provider: ProviderId; onClose: () => void }) {
  const [rows, setRows] = useState<RateHistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    erpApi
      .history({ provider, country: record.countryCode, currency: record.currencyCode })
      .then((r) => setRows(r.history))
      .catch((e: Error) => setError(e.message));
  }, [provider, record.countryCode, record.currencyCode]);
  const kind: Record<RateHistoryEntry['kind'], string> = {
    AUTO_UPDATE: 'Automatic',
    MANUAL_OVERRIDE: 'Manual override',
    OVERRIDE_REMOVED: 'Auto update resumed',
    API_RATE_ACCEPTED: 'Held rate accepted',
  };
  return (
    <Modal title={`History – ${record.currencyCode} → ${record.baseCurrency} (${record.countryName}, ${record.providerName})`} onClose={onClose}>
      {error && <Alert tone="danger">{error}</Alert>}
      {!rows && !error && <p className="text-sm text-muted">Loading…</p>}
      {rows && (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line text-sm">
            <thead className="bg-thead text-left text-xs font-semibold uppercase tracking-wide text-ink/70">
              <tr>
                <th className="px-2 py-2">When</th>
                <th className="px-2 py-2">Change</th>
                <th className="px-2 py-2 text-right">Previous</th>
                <th className="px-2 py-2 text-right">New</th>
                <th className="px-2 py-2">Effective</th>
                <th className="px-2 py-2">By</th>
                <th className="px-2 py-2">Reason</th>
              </tr>
            </thead>
            <tbody className={tableBody}>
              {rows.map((h) => (
                <tr key={h.id} className="align-top">
                  <td className="whitespace-nowrap px-2 py-2 text-xs text-muted">{formatDateTime(h.at)}</td>
                  <td className="px-2 py-2">{kind[h.kind]}</td>
                  <td className="px-2 py-2 text-right font-mono text-muted">{h.previousRate ?? '—'}</td>
                  <td className="px-2 py-2 text-right font-mono">{h.rate || '—'}</td>
                  <td className="whitespace-nowrap px-2 py-2">{h.effectiveDate}</td>
                  <td className="px-2 py-2 text-muted">{h.user}</td>
                  <td className="px-2 py-2 text-muted">{h.reason ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function SqlDialog({ sql, onClose }: { sql: string; onClose: () => void }) {
  return (
    <Modal title="SQL Server mapping preview (not executed)" onClose={onClose}>
      <pre className="max-h-[65vh] overflow-auto rounded-lg bg-ink p-4 font-mono text-xs leading-relaxed text-slate-100">{sql}</pre>
      <div className="mt-3 flex justify-end gap-2">
        <Button onClick={() => void navigator.clipboard?.writeText(sql)}>Copy</Button>
        <Button variant="primary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
