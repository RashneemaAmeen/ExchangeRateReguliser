import type { ProviderOption, ProviderView } from '../types/api';
import { cx } from '../lib/format';
import { Badge, Info, segGroup, segItem } from './ui';


/** Segmented control at the top of the dashboard: one provider, or all of them side by side. */
export function ProviderSelector({ value, options, onChange, oandaRateType, onOandaRateTypeChange }: {
  value: ProviderView;
  options: ProviderOption[];
  onChange: (v: ProviderView) => void;
  oandaRateType: string | null;
  onOandaRateTypeChange: (t: string) => void;
}) {
  const items: { id: ProviderView; label: string; hint: string; option?: ProviderOption }[] = [
    ...options.map((o) => ({ id: o.id as ProviderView, label: o.label, hint: o.description, option: o })),
    { id: 'compare', label: 'Compare All Providers', hint: 'Shows every provider side by side with the % difference from ExchangeRate-API. Read-only.' },
  ];
  const current = items.find((i) => i.id === value);
  const notConfigured = current?.option && !current.option.configured ? current.option : null;
  const oanda = options.find((o) => o.id === 'oanda');
  const showRateType = (value === 'oanda' || value === 'compare') && oanda?.rateTypes;
  const activeType = oanda?.rateTypes?.find((t) => t.id === (oandaRateType ?? oanda.defaultRateType));

  return (
    <section className="rounded-xl border border-line/80 bg-card px-5 py-3 shadow-soft" aria-labelledby="provider-heading">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="provider-heading" className="flex items-center text-base font-semibold text-ink">
          Rate provider
          <Info text="Choose where the rates come from, or compare all providers side by side. Reference (mid-market) rates, published daily – not bank buy/sell rates and not real-time. For invoices and payments use the rate agreed with your bank." />
        </h2>
        <div role="radiogroup" aria-label="Exchange rate provider" className={segGroup}>
          {items.map((i) => (
            <button
              key={i.id}
              type="button"
              role="radio"
              aria-checked={value === i.id}
              title={i.hint}
              onClick={() => onChange(i.id)}
              className={cx('inline-flex items-center gap-1.5', segItem(value === i.id))}
            >
              {i.label}
              {i.option && !i.option.configured && <Badge tone="warning">Key needed</Badge>}
            </button>
          ))}
        </div>
      </div>

      {showRateType && oanda?.rateTypes && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/60 pt-2">
          <span className="flex items-center text-sm font-medium text-ink">
            OANDA rate
            <Info
              text={`${activeType?.description ?? ''} Only what you view changes here. The ERP and the daily update use the server setting (${oanda.defaultRateType}).`}
            />
          </span>
          <div role="radiogroup" aria-label="OANDA rate type" className={segGroup}>
            {oanda.rateTypes.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={(oandaRateType ?? oanda.defaultRateType) === t.id}
                title={t.description}
                onClick={() => onOandaRateTypeChange(t.id)}
                className={segItem((oandaRateType ?? oanda.defaultRateType) === t.id, 'sm')}
              >
                {t.label.replace('Daily average ', '')}
              </button>
            ))}
          </div>
        </div>
      )}

      {notConfigured && (
        <p className="mt-2 flex items-center rounded-md bg-amber-50 px-3 py-1.5 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
          {notConfigured.label}: API key not set up
          <Info text={notConfigured.setupHint ?? ''} />
        </p>
      )}
    </section>
  );
}
