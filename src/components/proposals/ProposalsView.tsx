import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  PackagePlus,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useBizCore } from '../../context/BizCoreContext';
import {
  BillingType,
  Product,
  Proposal,
  ProposalLineItem,
  ProposalStatus,
  RateCardService,
} from '../../types/bizcore';
import { formatCurrency, formatDateByPreference } from '../../utils/formatting';
import { ConfirmModal } from '../ConfirmModal';
import { PrintableProposalModal } from './PrintableProposalModal';

type ProposalTab = 'proposals' | 'rate-card';

const BILLING_TYPES: BillingType[] = ['Fixed', 'Hourly', 'Monthly'];
const STATUS_LIST: ProposalStatus[] = ['Draft', 'Sent', 'Accepted', 'Rejected'];

const DEFAULT_TERMS =
  '50% deposit upon proposal acceptance; remaining 50% due upon final deliverable sign-off. Pricing valid through expiration date listed above.';

function generateProposalNumber(existing: Proposal[], prefix = 'PRP'): string {
  const year = new Date().getFullYear();
  let maxSeq = existing.length;
  for (const p of existing) {
    const match = p.proposalNumber.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

function defaultValidUntilDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export const ProposalsView: React.FC = () => {
  const {
    settings,
    moduleMeta,
    products,
    rateCardServices,
    proposals,
    saveRateCardService,
    deleteRateCardService,
    saveProposal,
    updateProposalStatus,
    deleteProposal,
    isSaving,
  } = useBizCore();

  const [activeTab, setActiveTab] = useState<ProposalTab>('proposals');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProposalStatus>('ALL');
  const [rateSearch, setRateSearch] = useState('');
  const [rateCategoryFilter, setRateCategoryFilter] = useState<string>('ALL');

  const [previewProposal, setPreviewProposal] = useState<Proposal | null>(null);
  const [deleteTargetProposal, setDeleteTargetProposal] = useState<Proposal | null>(null);
  const [deleteTargetService, setDeleteTargetService] = useState<RateCardService | null>(null);

  // Proposal Builder Form State
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingProposalId, setEditingProposalId] = useState<string | undefined>(undefined);
  const [editingCreatedAt, setEditingCreatedAt] = useState<string | undefined>(undefined);
  const [proposalNumber, setProposalNumber] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [validUntil, setValidUntil] = useState(defaultValidUntilDate);
  const [proposalStatus, setProposalStatus] = useState<ProposalStatus>('Draft');
  const [lineItems, setLineItems] = useState<ProposalLineItem[]>([]);
  const [discountMode, setDiscountMode] = useState<'flat' | 'percent'>('flat');
  const [discountInput, setDiscountInput] = useState<string>('0');
  const [terms, setTerms] = useState(DEFAULT_TERMS);
  const [builderError, setBuilderError] = useState<string | null>(null);

  // Inventory Product Picker Modal inside Builder / Rate Card
  const [inventoryPickerTarget, setInventoryPickerTarget] = useState<
    'proposal' | 'rate-card' | null
  >(null);
  const [inventorySearch, setInventorySearch] = useState('');

  // Rate Card Service Modal State
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState<string | undefined>(undefined);
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState('Consulting');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcBillingType, setSvcBillingType] = useState<BillingType>('Fixed');
  const [svcDefaultRate, setSvcDefaultRate] = useState('0');
  const [svcDefaultQty, setSvcDefaultQty] = useState('1');

  const prefix = useMemo(() => {
    const meta = moduleMeta.find((m) => m.moduleId === 'proposal-builder');
    return meta?.recordPrefix || 'PRP';
  }, [moduleMeta]);

  const kpis = useMemo(() => {
    const acceptedTotal = proposals
      .filter((p) => p.status === 'Accepted')
      .reduce((sum, p) => sum + p.totalAmount, 0);
    const openPipeline = proposals
      .filter((p) => p.status === 'Draft' || p.status === 'Sent')
      .reduce((sum, p) => sum + p.totalAmount, 0);
    const openCount = proposals.filter((p) => p.status === 'Draft' || p.status === 'Sent').length;
    return {
      totalProposals: proposals.length,
      acceptedTotal,
      openPipeline,
      openCount,
      rateCardCount: rateCardServices.length,
    };
  }, [proposals, rateCardServices.length]);

  const filteredProposals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return proposals.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.proposalNumber.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.clientCompany.toLowerCase().includes(q) ||
        p.projectTitle.toLowerCase().includes(q)
      );
    });
  }, [proposals, searchQuery, statusFilter]);

  const rateCategories = useMemo(() => {
    const set = new Set(rateCardServices.map((s) => s.category).filter(Boolean));
    return ['ALL', ...Array.from(set).sort()];
  }, [rateCardServices]);

  const filteredServices = useMemo(() => {
    const q = rateSearch.trim().toLowerCase();
    return rateCardServices.filter((s) => {
      if (rateCategoryFilter !== 'ALL' && s.category !== rateCategoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [rateCardServices, rateCategoryFilter, rateSearch]);

  const filteredProducts = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [inventorySearch, products]);

  // Live Proposal Math
  const builderTotals = useMemo(() => {
    const subtotal = roundMoney(lineItems.reduce((sum, item) => sum + item.lineTotal, 0));
    const parsedDisc = Math.max(0, Number(discountInput) || 0);
    const rawDiscount =
      discountMode === 'percent' ? subtotal * (Math.min(100, parsedDisc) / 100) : parsedDisc;
    const discountAmount = roundMoney(Math.min(subtotal, rawDiscount));
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const taxAmount = roundMoney(taxableBase * (settings.defaultTaxRate / 100));
    const totalAmount = roundMoney(taxableBase + taxAmount);
    return { subtotal, discountAmount, taxAmount, totalAmount };
  }, [discountInput, discountMode, lineItems, settings.defaultTaxRate]);

  const openNewProposalBuilder = (initialService?: RateCardService) => {
    setEditingProposalId(undefined);
    setEditingCreatedAt(undefined);
    setProposalNumber(generateProposalNumber(proposals, prefix));
    setClientName('');
    setClientCompany('');
    setClientEmail('');
    setProjectTitle('');
    setValidUntil(defaultValidUntilDate());
    setProposalStatus('Draft');
    setDiscountMode('flat');
    setDiscountInput('0');
    setTerms(DEFAULT_TERMS);
    setBuilderError(null);
    if (initialService) {
      setLineItems([
        {
          id: `li_${Date.now()}`,
          name: initialService.name,
          description: initialService.description,
          billingType: initialService.billingType,
          qty: initialService.defaultQty,
          rate: initialService.defaultRate,
          lineTotal: roundMoney(initialService.defaultQty * initialService.defaultRate),
        },
      ]);
    } else {
      setLineItems([]);
    }
    setActiveTab('proposals');
    setBuilderOpen(true);
  };

  const openEditProposalBuilder = (p: Proposal) => {
    setEditingProposalId(p.id);
    setEditingCreatedAt(p.createdAt);
    setProposalNumber(p.proposalNumber);
    setClientName(p.clientName);
    setClientCompany(p.clientCompany);
    setClientEmail(p.clientEmail);
    setProjectTitle(p.projectTitle);
    setValidUntil(p.validUntil ? p.validUntil.slice(0, 10) : defaultValidUntilDate());
    setProposalStatus(p.status);
    setLineItems(p.items.map((it) => ({ ...it })));
    setDiscountMode('flat');
    setDiscountInput(String(p.discountAmount));
    setTerms(p.terms);
    setBuilderError(null);
    setBuilderOpen(true);
  };

  const addServiceToProposal = (svc: RateCardService) => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: svc.name,
        description: svc.description,
        billingType: svc.billingType,
        qty: svc.defaultQty,
        rate: svc.defaultRate,
        lineTotal: roundMoney(svc.defaultQty * svc.defaultRate),
      },
    ]);
  };

  const addCustomLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        description: '',
        billingType: 'Fixed',
        qty: 1,
        rate: 0,
        lineTotal: 0,
      },
    ]);
  };

  const handleImportInventoryProduct = async (product: Product) => {
    if (inventoryPickerTarget === 'proposal') {
      setLineItems((prev) => [
        ...prev,
        {
          id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: product.name,
          description: `SKU: ${product.sku} (${product.category} · ${product.unit})`,
          billingType: 'Fixed',
          qty: 1,
          rate: product.salePrice,
          lineTotal: roundMoney(product.salePrice),
        },
      ]);
      setInventoryPickerTarget(null);
    } else if (inventoryPickerTarget === 'rate-card') {
      await saveRateCardService({
        name: product.name,
        category: product.category || 'Hardware & Supplies',
        description: `Inventory SKU ${product.sku} (${product.unit})`,
        billingType: 'Fixed',
        defaultRate: product.salePrice,
        defaultQty: 1,
      });
      setInventoryPickerTarget(null);
    }
  };

  const updateLineItem = (
    id: string,
    patch: Partial<Pick<ProposalLineItem, 'name' | 'description' | 'billingType' | 'qty' | 'rate'>>
  ) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        const qty = Math.max(0, Number(next.qty) || 0);
        const rate = Math.max(0, Number(next.rate) || 0);
        return {
          ...next,
          qty,
          rate,
          lineTotal: roundMoney(qty * rate),
        };
      })
    );
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleSaveProposal = async (openPrintAfter: boolean) => {
    setBuilderError(null);
    if (!clientName.trim() && !clientCompany.trim()) {
      setBuilderError('Enter a Client Name or Client Company.');
      return;
    }
    if (!projectTitle.trim()) {
      setBuilderError('Enter a Project Title.');
      return;
    }
    const cleanItems = lineItems.filter((it) => it.name.trim().length > 0);
    if (cleanItems.length === 0) {
      setBuilderError('Add at least one named line item to the proposal.');
      return;
    }

    const saved = await saveProposal({
      id: editingProposalId,
      createdAt: editingCreatedAt,
      proposalNumber: proposalNumber.trim() || generateProposalNumber(proposals, prefix),
      clientName: clientName.trim() || clientCompany.trim(),
      clientCompany: clientCompany.trim() || clientName.trim(),
      clientEmail: clientEmail.trim(),
      projectTitle: projectTitle.trim(),
      validUntil,
      items: cleanItems,
      discountAmount: builderTotals.discountAmount,
      taxAmount: builderTotals.taxAmount,
      totalAmount: builderTotals.totalAmount,
      terms: terms.trim(),
      status: proposalStatus,
    });

    if (saved) {
      setBuilderOpen(false);
      if (openPrintAfter) {
        setPreviewProposal(saved);
      }
    }
  };

  const openNewServiceModal = () => {
    setEditingServiceId(undefined);
    setSvcName('');
    setSvcCategory('Consulting');
    setSvcDescription('');
    setSvcBillingType('Fixed');
    setSvcDefaultRate('0');
    setSvcDefaultQty('1');
    setServiceModalOpen(true);
  };

  const openEditServiceModal = (svc: RateCardService) => {
    setEditingServiceId(svc.id);
    setSvcName(svc.name);
    setSvcCategory(svc.category);
    setSvcDescription(svc.description);
    setSvcBillingType(svc.billingType);
    setSvcDefaultRate(String(svc.defaultRate));
    setSvcDefaultQty(String(svc.defaultQty));
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!svcName.trim()) return;
    const saved = await saveRateCardService({
      id: editingServiceId,
      name: svcName.trim(),
      category: svcCategory.trim() || 'General',
      description: svcDescription.trim(),
      billingType: svcBillingType,
      defaultRate: Math.max(0, Number(svcDefaultRate) || 0),
      defaultQty: Math.max(1, Number(svcDefaultQty) || 1),
    });
    if (saved) {
      setServiceModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Proposal &amp; Rate Card Builder
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Maintain reusable rate cards, import inventory SKUs, and generate white-label PDF quotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeTab === 'rate-card' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setInventorySearch('');
                  setInventoryPickerTarget('rate-card');
                }}
                className="focus-accent flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <PackagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Import from Inventory</span>
              </button>
              <button
                type="button"
                onClick={openNewServiceModal}
                className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Service</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openNewProposalBuilder()}
              className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>New Proposal</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Pipeline</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatCurrency(kpis.openPipeline, settings.currency)}
          </p>
          <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
            {kpis.openCount} draft/sent quote(s)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Accepted Quotes</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(kpis.acceptedTotal, settings.currency)}
          </p>
          <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
            {proposals.filter((p) => p.status === 'Accepted').length} won proposal(s)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Proposals</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {kpis.totalProposals}
          </p>
          <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
            Prefix: {prefix} · Tax {settings.defaultTaxRate.toFixed(1)}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Rate Card Services
          </p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {kpis.rateCardCount}
          </p>
          <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
            {products.length} inventory SKUs ready to import
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('proposals')}
          className={`focus-accent rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'proposals'
              ? 'text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
          style={
            activeTab === 'proposals'
              ? {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }
              : undefined
          }
        >
          Proposals &amp; Quote Builder ({proposals.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setBuilderOpen(false);
            setActiveTab('rate-card');
          }}
          className={`focus-accent rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'rate-card'
              ? 'text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
          style={
            activeTab === 'rate-card'
              ? {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }
              : undefined
          }
        >
          Rate Card Catalog ({rateCardServices.length})
        </button>
      </div>

      {/* TAB 1: PROPOSALS LIST OR BUILDER */}
      {activeTab === 'proposals' && !builderOpen && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search proposal #, client, or project..."
                aria-label="Search proposals"
                className="focus-accent w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', ...STATUS_LIST] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`focus-accent rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {st === 'ALL' ? 'All Statuses' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {filteredProposals.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                      <th className="px-4 py-3">Proposal #</th>
                      <th className="px-4 py-3">Client &amp; Project</th>
                      <th className="px-4 py-3">Valid Until</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredProposals.map((p) => (
                      <tr
                        key={p.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="tabular-nums px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {p.proposalNumber}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {p.projectTitle}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {p.clientCompany || p.clientName}
                            {p.clientEmail ? ` · ${p.clientEmail}` : ''}
                          </p>
                        </td>
                        <td className="tabular-nums px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {p.validUntil
                            ? formatDateByPreference(p.validUntil, settings.dateFormat)
                            : '—'}
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatCurrency(p.totalAmount, settings.currency)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <select
                            value={p.status}
                            onChange={(e) =>
                              void updateProposalStatus(p.id, e.target.value as ProposalStatus)
                            }
                            aria-label={`Status for ${p.proposalNumber}`}
                            className={`focus-accent rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              p.status === 'Accepted'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : p.status === 'Rejected'
                                  ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300'
                                  : p.status === 'Sent'
                                    ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {STATUS_LIST.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewProposal(p)}
                              className="focus-accent inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>PDF / Print</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditProposalBuilder(p)}
                              aria-label={`Edit ${p.proposalNumber}`}
                              className="focus-accent rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetProposal(p)}
                              aria-label={`Delete ${p.proposalNumber}`}
                              className="focus-accent rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-10 text-center">
                <FileSpreadsheet
                  className="h-8 w-8 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No proposals match your filter
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Create a new client quote from your rate card or import inventory items.
                </p>
                <button
                  type="button"
                  onClick={() => openNewProposalBuilder()}
                  className="focus-accent mt-4 min-h-9 rounded-lg px-4 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--brand-accent)',
                    color: 'var(--brand-accent-contrast)',
                  }}
                >
                  Create Proposal
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: INTERACTIVE PROPOSAL BUILDER */}
      {activeTab === 'proposals' && builderOpen && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingProposalId ? `Edit ${proposalNumber}` : 'Create New Proposal'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uses Global Settings currency ({settings.currency}) and default tax rate (
                {settings.defaultTaxRate.toFixed(1)}%).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="focus-accent rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Back to Proposals
            </button>
          </div>

          {/* Client & Metadata Grid */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Proposal #
              </label>
              <input
                type="text"
                value={proposalNumber}
                onChange={(e) => setProposalNumber(e.target.value)}
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Client Contact Name *
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Elena Vance"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Client Company
              </label>
              <input
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="e.g. Northstar Logistics Ltd."
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Client Email
              </label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@company.com"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Project Title *
              </label>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="e.g. Warehouse Barcode & POS Rollout"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Valid Until
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Status
                </label>
                <select
                  value={proposalStatus}
                  onChange={(e) => setProposalStatus(e.target.value as ProposalStatus)}
                  className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Quick-Add Toolbar */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const svc = rateCardServices.find((s) => s.id === e.target.value);
                    if (svc) addServiceToProposal(svc);
                    e.target.value = '';
                  }}
                  aria-label="Insert service from Rate Card"
                  className="focus-accent min-h-9 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">+ Insert from Rate Card ({rateCardServices.length})</option>
                  {rateCardServices.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name} · {formatCurrency(svc.defaultRate, settings.currency)} (
                      {svc.billingType})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setInventorySearch('');
                    setInventoryPickerTarget('proposal');
                  }}
                  className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import from Inventory Products</span>
                </button>
              </div>

              <button
                type="button"
                onClick={addCustomLineItem}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Custom Line Item</span>
              </button>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            {lineItems.length > 0 ? (
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                    <th className="px-3 py-2.5">Deliverable / Item</th>
                    <th className="px-3 py-2.5">Billing Type</th>
                    <th className="px-3 py-2.5 w-24 text-right">Qty</th>
                    <th className="px-3 py-2.5 w-32 text-right">Rate</th>
                    <th className="px-3 py-2.5 text-right">Line Total</th>
                    <th className="px-3 py-2.5 w-12 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {lineItems.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2.5 align-top">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateLineItem(item.id, { name: e.target.value })}
                          placeholder="Service or product name..."
                          className="focus-accent w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, { description: e.target.value })
                          }
                          placeholder="Optional scope note or SKU reference..."
                          className="focus-accent mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50/60 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <select
                          value={item.billingType}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              billingType: e.target.value as BillingType,
                            })
                          }
                          className="focus-accent rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {BILLING_TYPES.map((bt) => (
                            <option key={bt} value={bt}>
                              {bt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={item.qty}
                          onChange={(e) =>
                            updateLineItem(item.id, { qty: Number(e.target.value) })
                          }
                          className="tabular-nums focus-accent w-20 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-right font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.rate}
                          onChange={(e) =>
                            updateLineItem(item.id, { rate: Number(e.target.value) })
                          }
                          className="tabular-nums focus-accent w-28 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-right font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </td>
                      <td className="tabular-nums px-3 py-3.5 align-top text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(item.lineTotal, settings.currency)}
                      </td>
                      <td className="px-3 py-2.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => removeLineItem(item.id)}
                          aria-label="Remove line item"
                          className="focus-accent rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No line items yet. Insert a service from your Rate Card, import an Inventory SKU, or
                add a custom line item above.
              </div>
            )}
          </div>

          {/* Terms & Totals */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Terms &amp; Conditions
              </label>
              <textarea
                rows={4}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Discount
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={discountMode}
                    onChange={(e) => setDiscountMode(e.target.value as 'flat' | 'percent')}
                    aria-label="Discount mode"
                    className="focus-accent rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="flat">Flat ({settings.currency})</option>
                    <option value="percent">% Percent</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    aria-label="Discount amount"
                    className="tabular-nums focus-accent w-24 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-right font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums font-mono">
                    {formatCurrency(builderTotals.subtotal, settings.currency)}
                  </dd>
                </div>
                {builderTotals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <dt>Discount Applied</dt>
                    <dd className="tabular-nums font-mono">
                      -{formatCurrency(builderTotals.discountAmount, settings.currency)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <dt>Tax ({settings.defaultTaxRate.toFixed(1)}%)</dt>
                  <dd className="tabular-nums font-mono">
                    {formatCurrency(builderTotals.taxAmount, settings.currency)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <dt>Grand Total</dt>
                  <dd className="tabular-nums font-mono">
                    {formatCurrency(builderTotals.totalAmount, settings.currency)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {builderError && (
            <p className="mt-4 text-xs font-medium text-red-600 dark:text-red-400">
              {builderError}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="focus-accent min-h-10 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveProposal(false)}
              className="focus-accent min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Save Proposal
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSaveProposal(true)}
              className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Save &amp; Preview PDF</span>
            </button>
          </div>
        </section>
      )}

      {/* TAB 2: RATE CARD CATALOG */}
      {activeTab === 'rate-card' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={rateSearch}
                onChange={(e) => setRateSearch(e.target.value)}
                placeholder="Search rate card services..."
                aria-label="Search rate card services"
                className="focus-accent w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              value={rateCategoryFilter}
              onChange={(e) => setRateCategoryFilter(e.target.value)}
              aria-label="Filter rate card by category"
              className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {rateCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {filteredServices.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                      <th className="px-4 py-3">Service / Item</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Billing</th>
                      <th className="px-4 py-3 text-right">Default Qty</th>
                      <th className="px-4 py-3 text-right">Default Rate</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredServices.map((svc) => (
                      <tr
                        key={svc.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {svc.name}
                          </p>
                          {svc.description && (
                            <p className="mt-0.5 max-w-md truncate text-xs text-slate-500 dark:text-slate-400">
                              {svc.description}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {svc.category}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {svc.billingType}
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                          {svc.defaultQty}
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatCurrency(svc.defaultRate, settings.currency)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openNewProposalBuilder(svc)}
                              className="focus-accent rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              + Quote
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditServiceModal(svc)}
                              aria-label={`Edit ${svc.name}`}
                              className="focus-accent rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetService(svc)}
                              aria-label={`Delete ${svc.name}`}
                              className="focus-accent rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No services in your Rate Card Catalog yet. Add a service or import from Inventory.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inventory Product Picker Modal */}
      {inventoryPickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Import from Inventory Products"
        >
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Import from Inventory Products
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {inventoryPickerTarget === 'proposal'
                    ? 'Select a product to insert into your current proposal quote.'
                    : 'Select a product to save into your reusable Rate Card Catalog.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInventoryPickerTarget(null)}
                aria-label="Close inventory picker"
                className="focus-accent flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Filter products by SKU, name, or category..."
                  className="focus-accent w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {prod.name}
                      </p>
                      <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{prod.sku}</span> · {prod.category} ·{' '}
                        {prod.stockQty} {prod.unit} in stock
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="tabular-nums font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(prod.salePrice, settings.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleImportInventoryProduct(prod)}
                        className="focus-accent rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--brand-accent)',
                          color: 'var(--brand-accent-contrast)',
                        }}
                      >
                        Import
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No inventory products found. Add SKUs inside Inventory &amp; PO Tracker first.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Rate Card Service Modal */}
      {serviceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Rate Card Service Editor"
        >
          <form
            onSubmit={handleSaveService}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingServiceId ? 'Edit Rate Card Service' : 'Add Rate Card Service'}
              </h3>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                aria-label="Close service editor"
                className="focus-accent rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Service Name *
                </label>
                <input
                  type="text"
                  required
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  placeholder="e.g. Monthly POS & Inventory Retainer"
                  className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <input
                    type="text"
                    value={svcCategory}
                    onChange={(e) => setSvcCategory(e.target.value)}
                    className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Billing Type
                  </label>
                  <select
                    value={svcBillingType}
                    onChange={(e) => setSvcBillingType(e.target.value as BillingType)}
                    className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {BILLING_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Default Rate ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={svcDefaultRate}
                    onChange={(e) => setSvcDefaultRate(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Default Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={svcDefaultQty}
                    onChange={(e) => setSvcDefaultQty(e.target.value)}
                    className="tabular-nums focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description / Scope Summary
                </label>
                <textarea
                  rows={3}
                  value={svcDescription}
                  onChange={(e) => setSvcDescription(e.target.value)}
                  className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="focus-accent rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="focus-accent rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                {editingServiceId ? 'Save Changes' : 'Add Service'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Branded Printable Proposal Modal */}
      <PrintableProposalModal
        proposal={previewProposal}
        settings={settings}
        onClose={() => setPreviewProposal(null)}
        onUpdateStatus={async (id, nextStatus) => {
          const ok = await updateProposalStatus(id, nextStatus);
          if (ok && previewProposal && previewProposal.id === id) {
            setPreviewProposal({ ...previewProposal, status: nextStatus });
          }
          return ok;
        }}
      />

      {/* Delete Proposal Confirm */}
      <ConfirmModal
        open={Boolean(deleteTargetProposal)}
        title={`Delete ${deleteTargetProposal?.proposalNumber ?? 'Proposal'}?`}
        description="This permanently removes this proposal record from IndexedDB."
        confirmLabel="Delete Proposal"
        destructive
        onCancel={() => setDeleteTargetProposal(null)}
        onConfirm={() => {
          if (deleteTargetProposal) {
            void deleteProposal(deleteTargetProposal.id);
          }
          setDeleteTargetProposal(null);
        }}
      />

      {/* Delete Rate Card Service Confirm */}
      <ConfirmModal
        open={Boolean(deleteTargetService)}
        title={`Remove "${deleteTargetService?.name ?? 'Service'}"?`}
        description="Existing saved proposals referencing this service will remain intact."
        confirmLabel="Remove Service"
        destructive
        onCancel={() => setDeleteTargetService(null)}
        onConfirm={() => {
          if (deleteTargetService) {
            void deleteRateCardService(deleteTargetService.id);
          }
          setDeleteTargetService(null);
        }}
      />
    </div>
  );
};
