import React, { useMemo } from 'react';
import {
  ArrowRight,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Layers,
  Package,
  Receipt,
  SlidersHorizontal,
} from 'lucide-react';
import { MODULE_REGISTRY } from '../constants/modules';
import { useBizCore } from '../context/BizCoreContext';
import { ModuleId } from '../types/bizcore';
import {
  formatCurrency,
  formatDateTimeByPreference,
  getCurrencyMeta,
} from '../utils/formatting';
import { BrandLogoMark, ModuleIcon } from './ModuleIcon';

export const DashboardView: React.FC = () => {
  const {
    settings,
    activityLog,
    products,
    purchaseOrders,
    sales,
    proposals,
    rateCardServices,
    calculatorPresets,
    watermarkPresets,
    setActiveView,
    setInventoryLowStockPreset,
    toggleModule,
  } = useBizCore();

  const enabledModules = MODULE_REGISTRY.filter((m) => settings.enabledModules[m.id]);
  const currency = getCurrencyMeta(settings.currency);

  const metrics = useMemo(() => {
    const lowStockItems = products.filter((p) => p.stockQty <= p.reorderLevel);
    const outOfStockItems = products.filter((p) => p.stockQty <= 0);
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaysSales = sales.filter((s) => s.createdAt.slice(0, 10) === todayStr);
    const todayRevenue = todaysSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const openProposals = proposals.filter(
      (p) => p.status === 'Draft' || p.status === 'Sent'
    );
    const openProposalValue = openProposals.reduce((sum, p) => sum + p.totalAmount, 0);
    const openPOs = purchaseOrders.filter(
      (po) => po.status === 'Draft' || po.status === 'Ordered'
    );

    return {
      totalProducts: products.length,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      todaySalesCount: todaysSales.length,
      todayRevenue,
      openProposalsCount: openProposals.length,
      openProposalValue,
      openPoCount: openPOs.length,
      totalPoCount: purchaseOrders.length,
      savedScenariosCount: calculatorPresets.length,
      savedWatermarkPresetsCount: watermarkPresets.length,
    };
  }, [
    calculatorPresets.length,
    products,
    proposals,
    purchaseOrders,
    sales,
    watermarkPresets.length,
  ]);

  const handleActivateAndOpen = async (moduleId: ModuleId) => {
    if (!settings.enabledModules[moduleId]) {
      const ok = await toggleModule(moduleId, true);
      if (ok) {
        setActiveView(moduleId);
      }
    } else {
      setActiveView(moduleId);
    }
  };

  const handleJumpLowStock = async () => {
    setInventoryLowStockPreset(true);
    await handleActivateAndOpen('inventory-po');
  };

  return (
    <div className="space-y-8">
      {/* Workspace Hero Banner */}
      <section className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-center">
        <div className="flex items-start gap-4">
          <BrandLogoMark
            logoDataUrl={settings.logoDataUrl}
            businessName={settings.businessName}
            sizeClass="w-12 h-12"
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {settings.businessName || 'BizCore Suite'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {settings.tagline || 'Zero-backend, offline-first business operating system shell'}
            </p>
            {(settings.email || settings.website) && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {settings.email && <span>{settings.email}</span>}
                {settings.email && settings.website && <span aria-hidden="true">·</span>}
                {settings.website && <span>{settings.website}</span>}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void handleActivateAndOpen('inventory-po')}
            className="focus-accent flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Inventory</span>
          </button>
          <button
            type="button"
            onClick={() => void handleActivateAndOpen('proposal-builder')}
            className="focus-accent flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Proposal</span>
          </button>
          <button
            type="button"
            onClick={() => void handleActivateAndOpen('pos-billing')}
            className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: 'var(--brand-accent-contrast)',
            }}
          >
            <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Open POS Register</span>
          </button>
        </div>
      </section>

      {/* 4-Column Live Operations KPI Row */}
      <section aria-label="Live workspace KPIs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => void handleJumpLowStock()}
            className="focus-accent rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Inventory &amp; Stock Alerts
            </p>
            <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {metrics.totalProducts} SKUs
            </p>
            <p
              className={`tabular-nums mt-1 text-xs ${
                metrics.lowStockCount > 0
                  ? 'font-medium text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {metrics.lowStockCount > 0
                ? `${metrics.lowStockCount} low stock (${metrics.outOfStockCount} out) · ${metrics.openPoCount} open POs`
                : `All stocked items healthy · ${metrics.openPoCount} open POs`}
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleActivateAndOpen('pos-billing')}
            className="focus-accent rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Today&apos;s POS Sales
            </p>
            <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(metrics.todayRevenue, settings.currency)}
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
              {metrics.todaySalesCount} sale(s) today · {sales.length} total ({currency.code})
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleActivateAndOpen('proposal-builder')}
            className="focus-accent rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Open Proposals Pipeline
            </p>
            <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(metrics.openProposalValue, settings.currency)}
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
              {metrics.openProposalsCount} open quote(s) · {rateCardServices.length} rate card items
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleActivateAndOpen('roi-calculator')}
            className="focus-accent rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tools &amp; Active Modules
            </p>
            <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {enabledModules.length} / {MODULE_REGISTRY.length} Active
            </p>
            <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
              {metrics.savedScenariosCount} calc scenarios · {metrics.savedWatermarkPresetsCount}{' '}
              studio presets · {activityLog.length} logs
            </p>
          </button>
        </div>
      </section>

      {/* Enabled Modules Quick-Jump */}
      <section aria-labelledby="quick-jump-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="quick-jump-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Active Module Workspaces
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Direct shortcuts to modules currently mounted in your sidebar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className="focus-accent flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline whitespace-nowrap"
            style={{ color: 'var(--brand-accent)' }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Global Settings</span>
          </button>
        </div>

        {enabledModules.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {enabledModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveView(mod.id)}
                className="focus-accent group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: 'var(--brand-accent-soft)',
                        color: 'var(--brand-accent)',
                      }}
                    >
                      <ModuleIcon name={mod.iconName} className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Live Module · {mod.phase}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {mod.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {mod.description}
                  </p>
                </div>

                <div
                  className="mt-4 flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  <span>Open workspace</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No modules are currently enabled
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Activate Inventory, POS, or Phase 3 slots below. Local IndexedDB records remain
                  preserved while modules are hidden.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('settings')}
              className="focus-accent min-h-10 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              Configure Modules
            </button>
          </div>
        )}
      </section>

      {/* Module Registry */}
      <section aria-labelledby="module-slots-heading" className="space-y-4">
        <div>
          <h2
            id="module-slots-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Module Architecture Registry
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Toggle any module to show/hide its sidebar tab while keeping local IndexedDB records
            intact.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="hidden px-4 py-3 md:table-cell">Connected Stores</th>
                  <th className="px-4 py-3">Sidebar State</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {MODULE_REGISTRY.map((mod) => {
                  const isEnabled = Boolean(settings.enabledModules[mod.id]);
                  return (
                    <tr
                      key={mod.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <ModuleIcon name={mod.iconName} className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {mod.name}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400 max-w-md">
                              {mod.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        Active · {mod.phase}
                      </td>
                      <td className="hidden px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 md:table-cell">
                        {mod.reservedStoreNames.join(', ')}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isEnabled}
                          onClick={() => void toggleModule(mod.id)}
                          className="focus-accent inline-flex items-center gap-2.5 rounded-lg py-1 text-xs font-medium"
                        >
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              isEnabled ? '' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                            style={
                              isEnabled ? { backgroundColor: 'var(--brand-accent)' } : undefined
                            }
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                isEnabled ? 'translate-x-4.5' : 'translate-x-1'
                              }`}
                            />
                          </span>
                          <span
                            className={
                              isEnabled
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {isEnabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleActivateAndOpen(mod.id)}
                          className="focus-accent inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <span>{isEnabled ? 'Open Workspace' : 'Activate & Open'}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recent Activity Log Snippet */}
      <section aria-labelledby="recent-activity-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="recent-activity-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Recent Activity
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Latest audit events written to IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('backup')}
            className="focus-accent flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline whitespace-nowrap"
            style={{ color: 'var(--brand-accent)' }}
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Full Log</span>
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {activityLog.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activityLog.slice(0, 6).map((entry) => (
                    <tr
                      key={entry.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="tabular-nums px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap font-mono">
                        {formatDateTimeByPreference(entry.timestamp, settings.dateFormat)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {entry.actionType.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {entry.area}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                        {entry.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No activity events recorded yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
