import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { BusinessSettings, Proposal, ProposalStatus } from '../../types/bizcore';
import { formatCurrency, formatDateByPreference } from '../../utils/formatting';
import { BrandLogoMark } from '../ModuleIcon';

interface PrintableProposalModalProps {
  proposal: Proposal | null;
  settings: BusinessSettings;
  onClose: () => void;
  onUpdateStatus?: (proposalId: string, status: ProposalStatus) => Promise<boolean>;
}

const STATUS_OPTIONS: ProposalStatus[] = ['Draft', 'Sent', 'Accepted', 'Rejected'];

export const PrintableProposalModal: React.FC<PrintableProposalModalProps> = ({
  proposal,
  settings,
  onClose,
  onUpdateStatus,
}) => {
  if (!proposal) return null;

  const subtotal = proposal.items.reduce((sum, item) => sum + item.lineTotal, 0);

  return createPortal(
    <div
      className="print-portal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Proposal ${proposal.proposalNumber}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 print:max-h-none print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Toolbar (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Proposal Preview · {proposal.proposalNumber}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Client-ready white-label document. Print or save as PDF via your browser dialog.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onUpdateStatus && (
              <select
                value={proposal.status}
                onChange={(e) => void onUpdateStatus(proposal.id, e.target.value as ProposalStatus)}
                aria-label="Update proposal status"
                className="focus-accent min-h-9 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    Status: {st}
                  </option>
                ))}
              </select>
            )}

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
              <span>Print / Save as PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close proposal preview"
              className="focus-accent flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Crisp Black-on-White Printable Proposal Document */}
        <div className="print-sheet-a4 overflow-y-auto bg-white p-8 text-slate-900 sm:p-10 print:overflow-visible print:p-0">
          {/* Executive Header */}
          <div className="flex flex-col justify-between gap-6 border-b-2 border-slate-900 pb-6 sm:flex-row">
            <div className="flex items-start gap-4">
              <BrandLogoMark
                logoDataUrl={settings.logoDataUrl}
                businessName={settings.businessName}
                sizeClass="w-14 h-14"
              />
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  {settings.businessName || 'BizCore Suite'}
                </h1>
                {settings.tagline && (
                  <p className="mt-0.5 text-xs font-medium text-slate-600">{settings.tagline}</p>
                )}
                <div className="mt-2 space-y-0.5 text-xs text-slate-600">
                  {settings.address && <p>{settings.address}</p>}
                  {(settings.email || settings.phone) && (
                    <p>{[settings.email, settings.phone].filter(Boolean).join(' · ')}</p>
                  )}
                  {settings.website && <p>{settings.website}</p>}
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="font-display text-xl font-bold tracking-tight text-slate-900">
                PROPOSAL &amp; QUOTE
              </p>
              <p className="tabular-nums mt-1 font-mono text-sm font-semibold text-slate-800">
                {proposal.proposalNumber}
              </p>
              <div className="mt-2 space-y-0.5 text-xs text-slate-600">
                <p className="tabular-nums">
                  Issued: {formatDateByPreference(proposal.createdAt, settings.dateFormat)}
                </p>
                {proposal.validUntil && (
                  <p className="tabular-nums">
                    Valid Until: {formatDateByPreference(proposal.validUntil, settings.dateFormat)}
                  </p>
                )}
                <p className="font-semibold text-slate-800">Status: {proposal.status}</p>
              </div>
            </div>
          </div>

          {/* Prepared For / Project Overview */}
          <div className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Prepared For
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {proposal.clientCompany || proposal.clientName}
              </p>
              {proposal.clientCompany && proposal.clientName && (
                <p className="text-xs text-slate-700">Attn: {proposal.clientName}</p>
              )}
              {proposal.clientEmail && (
                <p className="mt-0.5 text-xs text-slate-600">{proposal.clientEmail}</p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Project / Engagement
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {proposal.projectTitle}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Currency: {settings.currency} · {proposal.items.length} line item(s)
              </p>
            </div>
          </div>

          {/* Itemized Scope & Pricing Table */}
          <div className="mt-7 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-slate-300 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2.5 pr-4">Item / Deliverable</th>
                  <th className="py-2.5 pr-3">Billing</th>
                  <th className="py-2.5 pr-3 text-right">Qty</th>
                  <th className="py-2.5 pr-3 text-right">Rate</th>
                  <th className="py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {proposal.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 align-top">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      {item.description && (
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {item.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 align-top text-xs text-slate-600 whitespace-nowrap">
                      {item.billingType}
                    </td>
                    <td className="tabular-nums py-3 pr-3 align-top text-right font-mono text-xs text-slate-700">
                      {item.qty}
                    </td>
                    <td className="tabular-nums py-3 pr-3 align-top text-right font-mono text-xs text-slate-700">
                      {formatCurrency(item.rate, settings.currency)}
                    </td>
                    <td className="tabular-nums py-3 align-top text-right font-mono text-xs font-semibold text-slate-900">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Investment Summary */}
          <div className="mt-6 flex justify-end border-t border-slate-200 pt-5">
            <dl className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(subtotal, settings.currency)}
                </dd>
              </div>
              {proposal.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd className="tabular-nums font-mono">
                    -{formatCurrency(proposal.discountAmount, settings.currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <dt>Tax ({settings.defaultTaxRate.toFixed(1)}%)</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(proposal.taxAmount, settings.currency)}
                </dd>
              </div>
              <div className="flex justify-between border-t-2 border-slate-900 pt-2.5 text-base font-bold text-slate-900">
                <dt>Total Investment ({settings.currency})</dt>
                <dd className="tabular-nums font-mono">
                  {formatCurrency(proposal.totalAmount, settings.currency)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Terms & Conditions */}
          {proposal.terms.trim() && (
            <div className="mt-8 border-t border-slate-200 pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Terms &amp; Conditions
              </h3>
              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                {proposal.terms}
              </p>
            </div>
          )}

          {/* Client Acceptance Signature Block */}
          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-slate-200 pt-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Submitted By ({settings.businessName || 'BizCore Suite'})
              </p>
              <div className="mt-8 border-b border-slate-400 pb-1 text-xs text-slate-500">
                Authorized Representative
              </div>
              <p className="tabular-nums mt-1.5 text-[11px] text-slate-500">
                Date: {formatDateByPreference(proposal.createdAt, settings.dateFormat)}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Client Acceptance ({proposal.clientCompany || proposal.clientName})
              </p>
              <div className="mt-8 border-b border-slate-400 pb-1 text-xs text-slate-500">
                Authorized Signature &amp; Printed Name
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">Date: ________________________</p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
