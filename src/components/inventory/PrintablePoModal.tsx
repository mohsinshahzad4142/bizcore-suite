import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { BusinessSettings, PurchaseOrder, Supplier } from '../../types/bizcore';
import { formatCurrency, formatDateByPreference } from '../../utils/formatting';
import { BrandLogoMark } from '../ModuleIcon';

interface PrintablePoModalProps {
  po: PurchaseOrder | null;
  supplier: Supplier | undefined;
  settings: BusinessSettings;
  onClose: () => void;
}

export const PrintablePoModal: React.FC<PrintablePoModalProps> = ({
  po,
  supplier,
  settings,
  onClose,
}) => {
  if (!po) return null;

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div
      className="print-portal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Purchase Order ${po.poNumber}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 print:max-h-none print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Modal Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Purchase Order · {po.poNumber}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Print or save as PDF via your browser print dialog.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="focus-accent flex min-h-9 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium"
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
              aria-label="Close purchase order preview"
              className="focus-accent flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Surface (always crisp black-on-white) */}
        <div className="print-sheet-a4 overflow-y-auto bg-white p-8 text-slate-900 print:overflow-visible">
          <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 sm:flex-row">
            <div className="flex items-start gap-3.5">
              <BrandLogoMark
                logoDataUrl={settings.logoDataUrl}
                businessName={settings.businessName}
                sizeClass="w-12 h-12"
              />
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  {settings.businessName || 'BizCore Suite'}
                </h3>
                {settings.tagline && (
                  <p className="text-xs text-slate-600">{settings.tagline}</p>
                )}
                <div className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                  {settings.address && <p>{settings.address}</p>}
                  {(settings.email || settings.phone) && (
                    <p>
                      {[settings.email, settings.phone].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="font-display text-lg font-bold tracking-tight text-slate-900">
                PURCHASE ORDER
              </p>
              <p className="tabular-nums mt-1 font-mono text-sm font-semibold text-slate-800">
                {po.poNumber}
              </p>
              <p className="tabular-nums mt-1 text-xs text-slate-600">
                Created: {formatDateByPreference(po.createdAt, settings.dateFormat)}
              </p>
              {po.receivedAt && (
                <p className="tabular-nums text-xs text-slate-600">
                  Received: {formatDateByPreference(po.receivedAt, settings.dateFormat)}
                </p>
              )}
              <p className="mt-1 text-xs font-medium text-slate-700">Status: {po.status}</p>
            </div>
          </div>

          {/* Vendor Block */}
          <div className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-slate-500">Supplier / Vendor</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {supplier?.name ?? 'Unknown Supplier'}
              </p>
              {supplier?.contactPerson && (
                <p className="text-xs text-slate-600">Attn: {supplier.contactPerson}</p>
              )}
              {supplier?.address && <p className="text-xs text-slate-600">{supplier.address}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-slate-500">Vendor Contact</p>
              <p className="mt-1 text-xs text-slate-700">{supplier?.email || '—'}</p>
              <p className="text-xs text-slate-700">{supplier?.phone || '—'}</p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-300 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pr-3">SKU</th>
                  <th className="py-2.5 pr-3">Item Description</th>
                  <th className="py-2.5 pr-3 text-right">Qty</th>
                  <th className="py-2.5 pr-3 text-right">Unit Cost</th>
                  <th className="py-2.5 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {po.items.map((item, idx) => (
                  <tr key={`${item.productId}_${idx}`}>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">{item.sku}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{item.productName}</td>
                    <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-xs">
                      {item.qty}
                    </td>
                    <td className="tabular-nums py-2.5 pr-3 text-right font-mono text-xs">
                      {formatCurrency(item.unitCost, settings.currency)}
                    </td>
                    <td className="tabular-nums py-2.5 text-right font-mono text-xs font-semibold">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
            <dl className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(po.subtotal, settings.currency)}
                </dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Tax ({settings.defaultTaxRate.toFixed(1)}%)</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(po.taxAmount, settings.currency)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
                <dt>Total ({settings.currency})</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(po.totalAmount, settings.currency)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
