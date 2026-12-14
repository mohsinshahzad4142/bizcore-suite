import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { BusinessSettings, CalculatorMode } from '../../types/bizcore';
import { formatDateByPreference } from '../../utils/formatting';
import { BrandLogoMark } from '../ModuleIcon';

export interface CalcReportMetric {
  label: string;
  value: string;
  subtext?: string;
}

export interface CalcReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}

export interface CalcReportRow {
  [key: string]: string;
}

interface PrintableCalcReportModalProps {
  open: boolean;
  onClose: () => void;
  settings: BusinessSettings;
  reportTitle: string;
  mode: CalculatorMode;
  preparedFor: string;
  assumptions: Array<{ label: string; value: string }>;
  metrics: CalcReportMetric[];
  columns: CalcReportColumn[];
  rows: CalcReportRow[];
  chartSnapshot?: React.ReactNode;
}

const MODE_LABELS: Record<CalculatorMode, string> = {
  roi: 'Business / Marketing ROI Projection',
  loan: 'Equipment & Loan Amortization Report',
  solar: '10-Year Energy & Solar Savings Forecast',
};

export const PrintableCalcReportModal: React.FC<PrintableCalcReportModalProps> = ({
  open,
  onClose,
  settings,
  reportTitle,
  mode,
  preparedFor,
  assumptions,
  metrics,
  columns,
  rows,
  chartSnapshot,
}) => {
  if (!open) return null;

  return createPortal(
    <div
      className="print-portal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Printable Financial Report"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 print:max-h-none print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Toolbar */}
        <div className="no-print flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Branded Financial Report · {MODE_LABELS[mode]}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              White-label client report formatted for clean A4 / Letter PDF output.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="focus-accent flex min-h-9 items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report preview"
              className="focus-accent flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Crisp Black-on-White Printable Document */}
        <div className="print-sheet-a4 overflow-y-auto bg-white p-8 text-slate-900 sm:p-10 print:overflow-visible print:p-0">
          <div className="flex flex-col justify-between gap-6 border-b-2 border-slate-900 pb-5 sm:flex-row">
            <div className="flex items-start gap-3.5">
              <BrandLogoMark
                logoDataUrl={settings.logoDataUrl}
                businessName={settings.businessName}
                sizeClass="w-12 h-12"
              />
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900">
                  {settings.businessName || 'BizCore Suite'}
                </h1>
                {settings.tagline && (
                  <p className="text-xs text-slate-600">{settings.tagline}</p>
                )}
                {(settings.email || settings.phone || settings.website) && (
                  <p className="mt-1 text-xs text-slate-600">
                    {[settings.email, settings.phone, settings.website].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {MODE_LABELS[mode]}
              </p>
              <p className="mt-0.5 font-display text-lg font-bold text-slate-900">
                {reportTitle || 'Financial Estimate'}
              </p>
              <p className="tabular-nums mt-1 text-xs text-slate-600">
                Generated: {formatDateByPreference(new Date().toISOString(), settings.dateFormat)}
              </p>
              {preparedFor.trim() && (
                <p className="text-xs font-medium text-slate-700">
                  Prepared for: {preparedFor}
                </p>
              )}
            </div>
          </div>

          {/* Assumptions Bar */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Scenario Parameters ({settings.currency})
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {assumptions.map((a) => (
                <div key={a.label}>
                  <p className="text-[11px] text-slate-500">{a.label}</p>
                  <p className="tabular-nums font-mono text-xs font-semibold text-slate-900">
                    {a.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Summary KPI Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-lg border border-slate-200 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                <p className="tabular-nums mt-1 font-display text-base font-bold text-slate-900">
                  {m.value}
                </p>
                {m.subtext && <p className="mt-0.5 text-[11px] text-slate-500">{m.subtext}</p>}
              </div>
            ))}
          </div>

          {/* Embedded Chart Snapshot */}
          {chartSnapshot && (
            <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
              {chartSnapshot}
            </div>
          )}

          {/* Projection / Amortization Table */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 font-semibold text-slate-600">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`py-2 pr-3 ${col.align === 'right' ? 'text-right' : ''}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`tabular-nums py-2 pr-3 font-mono text-slate-800 ${
                          col.align === 'right' ? 'text-right' : ''
                        }`}
                      >
                        {row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
