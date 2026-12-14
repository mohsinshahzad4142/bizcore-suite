import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, Printer, X } from 'lucide-react';
import { BusinessSettings, SaleRecord } from '../../types/bizcore';
import { formatCurrency, formatDateTimeByPreference } from '../../utils/formatting';
import { BrandLogoMark } from '../ModuleIcon';

interface ReceiptModalProps {
  sale: SaleRecord | null;
  settings: BusinessSettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, settings, onClose }) => {
  const [paperMode, setPaperMode] = useState<'80mm' | 'a4'>('80mm');

  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div
      className="print-portal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt ${sale.invoiceNumber}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 print:max-h-none print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setPaperMode('80mm')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  paperMode === '80mm'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Thermal 80mm
              </button>
              <button
                type="button"
                onClick={() => setPaperMode('a4')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  paperMode === 'a4'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Standard A4
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF / Print</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="focus-accent flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Receipt Paper Preview */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-6 dark:bg-slate-950 print:overflow-visible print:bg-white print:p-0">
          <div
            className={`mx-auto bg-white text-slate-900 shadow-sm print:shadow-none ${
              paperMode === '80mm'
                ? 'print-sheet-80mm max-w-[320px] rounded-lg border border-slate-200 p-5'
                : 'print-sheet-a4 max-w-xl rounded-lg border border-slate-200 p-8'
            }`}
          >
            {/* Header */}
            <div
              className={`border-b border-dashed border-slate-300 pb-4 ${
                paperMode === '80mm' ? 'text-center' : 'flex items-start justify-between gap-4'
              }`}
            >
              <div
                className={
                  paperMode === '80mm' ? 'flex flex-col items-center' : 'flex items-start gap-3'
                }
              >
                <BrandLogoMark
                  logoDataUrl={settings.logoDataUrl}
                  businessName={settings.businessName}
                  sizeClass={paperMode === '80mm' ? 'w-10 h-10 mb-2' : 'w-11 h-11'}
                />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {settings.businessName || 'BizCore Suite'}
                  </h3>
                  {settings.address && (
                    <p className="mt-0.5 text-[11px] text-slate-600">{settings.address}</p>
                  )}
                  {(settings.phone || settings.email) && (
                    <p className="text-[11px] text-slate-600">
                      {[settings.phone, settings.email].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <div className={paperMode === '80mm' ? 'mt-3' : 'text-right'}>
                <p className="font-mono text-xs font-bold text-slate-900">
                  {sale.invoiceNumber}
                </p>
                <p className="tabular-nums text-[11px] text-slate-600">
                  {formatDateTimeByPreference(sale.createdAt, settings.dateFormat)}
                </p>
              </div>
            </div>

            {/* Customer & Payment Meta */}
            <div className="border-b border-dashed border-slate-300 py-2.5 text-[11px] text-slate-700">
              <div className="flex justify-between gap-2">
                <span>Customer: {sale.customerName}</span>
                <span>Pay: {sale.paymentMethod}</span>
              </div>
              {sale.customerPhone && <p className="mt-0.5">Phone: {sale.customerPhone}</p>}
            </div>

            {/* Items */}
            <table className="mt-3 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-[11px] text-slate-500">
                  <th className="py-1.5 pr-2">Item</th>
                  <th className="py-1.5 pr-2 text-right">Qty</th>
                  <th className="py-1.5 pr-2 text-right">Rate</th>
                  <th className="py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sale.items.map((item, idx) => (
                  <tr key={`${item.productId}_${idx}`}>
                    <td className="py-2 pr-2">
                      <p className="font-medium text-slate-900">{item.productName}</p>
                      <p className="font-mono text-[10px] text-slate-500">{item.sku}</p>
                    </td>
                    <td className="tabular-nums py-2 pr-2 text-right font-mono">{item.qty}</td>
                    <td className="tabular-nums py-2 pr-2 text-right font-mono">
                      {formatCurrency(item.unitPrice, settings.currency)}
                    </td>
                    <td className="tabular-nums py-2 text-right font-mono font-semibold">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <dl className="mt-3 space-y-1 border-t border-dashed border-slate-300 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(sale.subtotal, settings.currency)}
                </dd>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <dt>Discount</dt>
                  <dd className="tabular-nums font-mono">
                    -{formatCurrency(sale.discountAmount, settings.currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <dt>Tax ({settings.defaultTaxRate.toFixed(1)}%)</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(sale.taxAmount, settings.currency)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
                <dt>Grand Total</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(sale.totalAmount, settings.currency)}
                </dd>
              </div>
            </dl>

            <p className="mt-5 border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-500">
              Thank you for your business · {settings.businessName || 'BizCore Suite'}
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
