import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useBizCore } from '../context/BizCoreContext';
import { validateBackupPayload } from '../storage/db';
import { ActivityActionType, BackupPayload } from '../types/bizcore';
import { formatBytes, formatDateTimeByPreference } from '../utils/formatting';
import { ConfirmModal } from './ConfirmModal';

const ACTION_FILTERS: Array<{ value: 'ALL' | ActivityActionType; label: string }> = [
  { value: 'ALL', label: 'All Events' },
  { value: 'POS_SALE_COMPLETED', label: 'POS Sales' },
  { value: 'PO_RECEIVED', label: 'POs Received' },
  { value: 'PO_CREATED', label: 'POs Created' },
  { value: 'STOCK_ADJUSTED', label: 'Stock Adjustments' },
  { value: 'PRODUCT_CREATED', label: 'Products Created' },
  { value: 'PRODUCT_UPDATED', label: 'Products Updated' },
  { value: 'SUPPLIER_SAVED', label: 'Suppliers' },
  { value: 'RATE_CARD_SAVED', label: 'Rate Card Saved' },
  { value: 'PROPOSAL_SAVED', label: 'Proposals Saved' },
  { value: 'PROPOSAL_STATUS_UPDATED', label: 'Proposal Status' },
  { value: 'CALC_PRESET_SAVED', label: 'Calc Scenarios' },
  { value: 'WATERMARK_PRESET_SAVED', label: 'Watermark Presets' },
  { value: 'WATERMARK_BATCH_EXPORTED', label: 'Watermark ZIPs' },
  { value: 'SETTINGS_UPDATED', label: 'Settings Updated' },
  { value: 'MODULE_TOGGLED', label: 'Modules Toggled' },
  { value: 'BACKUP_EXPORTED', label: 'Exports' },
  { value: 'BACKUP_RESTORED', label: 'Restores' },
  { value: 'SAMPLE_DATA_LOADED', label: 'Sample Loads' },
  { value: 'FACTORY_RESET', label: 'Resets' },
];

export const BackupDataView: React.FC = () => {
  const {
    settings,
    activityLog,
    products,
    suppliers,
    purchaseOrders,
    sales,
    stockMovements,
    rateCardServices,
    proposals,
    calculatorPresets,
    watermarkPresets,
    storageStats,
    exportBackup,
    validateAndRestoreBackup,
    loadSampleData,
    factoryReset,
    isSaving,
  } = useBizCore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    filename: string;
    rawText: string;
    preview: BackupPayload;
  } | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'ALL' | ActivityActionType>('ALL');

  const handleBackupFile = async (file: File) => {
    setRestoreError(null);
    setPendingRestore(null);

    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      setRestoreError('Please choose a valid .json backup file exported from BizCore Suite.');
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      const validation = validateBackupPayload(parsed);

      if (!validation.valid || !validation.payload) {
        setRestoreError(validation.error ?? 'Backup schema validation failed.');
        return;
      }

      setPendingRestore({
        filename: file.name,
        rawText,
        preview: validation.payload,
      });
    } catch {
      setRestoreError('Unable to parse JSON. Make sure the file is not corrupted.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleBackupFile(file);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    const ok = await validateAndRestoreBackup(pendingRestore.rawText);
    if (ok) {
      setPendingRestore(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activityLog.filter((entry) => {
      if (actionFilter !== 'ALL' && entry.actionType !== actionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.details.toLowerCase().includes(q) ||
        entry.area.toLowerCase().includes(q) ||
        entry.actionType.toLowerCase().includes(q)
      );
    });
  }, [activityLog, actionFilter, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Backup, Restore &amp; Activity Log
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Portable JSON snapshots for all 12 IndexedDB stores, sample data seeding, and audit history.
        </p>
      </div>

      {/* Export / Restore / Sample / Reset Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Export & Quick Operations Card */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Master Backup &amp; Lifecycle Controls
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Export a single timestamped <code className="font-mono text-xs">.json</code> bundle
              containing settings, inventory, suppliers, POs, POS sales, proposals, rate cards,
              saved presets, and logs.
            </p>

            {/* IndexedDB Store Counts (all 12 stores) */}
            <dl className="mt-5 grid grid-cols-2 gap-3 border-y border-slate-200 py-4 dark:border-slate-800 sm:grid-cols-4">
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">products</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.productsCount ?? products.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">suppliers</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.suppliersCount ?? suppliers.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">purchase_orders</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.purchaseOrdersCount ?? purchaseOrders.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">sales</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.salesCount ?? sales.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">stock_movements</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.stockMovementsCount ?? stockMovements.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">rate_card</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.rateCardServicesCount ?? rateCardServices.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">proposals</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.proposalsCount ?? proposals.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">calc_presets</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.calculatorPresetsCount ?? calculatorPresets.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">watermark_presets</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.watermarkPresetsCount ?? watermarkPresets.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">activity_log</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.activityLogCount ?? activityLog.length} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">settings</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.settingsCount ?? 1} rec
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">modules_meta</dt>
                <dd className="tabular-nums mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {storageStats?.moduleMetaCount ?? 5} rec
                </dd>
              </div>
            </dl>

            <p className="tabular-nums mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Database: {storageStats?.dbName ?? 'BizCoreSuiteDB'} v
                {storageStats?.dbVersion ?? 3} · Usage:{' '}
                {formatBytes(storageStats?.estimatedUsageBytes)}
              </span>
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void exportBackup()}
              className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Export Master Backup (.JSON)</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void loadSampleData()}
              className="focus-accent flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Load Sample Business Data</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => setConfirmResetOpen(true)}
              className="focus-accent flex min-h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Factory Reset</span>
            </button>
          </div>
        </section>

        {/* Import / Restore Dropzone Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Import / Restore Backup (.JSON)
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Drag and drop a previously exported BizCore Suite backup file or select from disk to
            validate and restore IndexedDB state.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleBackupFile(file);
            }}
            className="sr-only"
            id="restore-backup-input"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              dragActive
                ? 'border-slate-900 bg-slate-50 dark:border-slate-200 dark:bg-slate-800/60'
                : 'border-slate-300 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-950/40'
            }`}
          >
            <Upload className="h-6 w-6 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
              Drop <span className="font-mono text-xs">bizcore-backup-*.json</span> here
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Schema and signature are verified before modifying IndexedDB.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="focus-accent mt-4 min-h-9 rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Choose Backup File
            </button>
          </div>

          {restoreError && (
            <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
              {restoreError}
            </p>
          )}

          {pendingRestore && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <FileJson
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Validated Backup: {pendingRestore.filename}
                    </p>
                    <p className="tabular-nums mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Workspace: {pendingRestore.preview.data.settings.businessName} ·{' '}
                      {pendingRestore.preview.data.activity_log.length} log events · Exported{' '}
                      {formatDateTimeByPreference(
                        pendingRestore.preview.exportedAt,
                        settings.dateFormat
                      )}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingRestore(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmRestore()}
                  className="focus-accent flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--brand-accent)',
                    color: 'var(--brand-accent-contrast)',
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Confirm &amp; Restore</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Activity Log Section */}
      <section aria-labelledby="audit-log-heading" className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2
              id="audit-log-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              System Activity Log
            </h2>
            <p className="tabular-nums text-sm text-slate-500 dark:text-slate-400">
              Showing {filteredLogs.length} of {activityLog.length} locally stored events.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search details or area..."
                aria-label="Search activity log"
                className="focus-accent w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:w-56"
              />
            </div>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value as 'ALL' | ActivityActionType)}
              aria-label="Filter by action type"
              className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {ACTION_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {filteredLogs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action Type</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredLogs.map((entry) => (
                    <tr
                      key={entry.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="tabular-nums px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDateTimeByPreference(entry.timestamp, settings.dateFormat)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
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
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No matching activity records
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try clearing your search filter or performing an action in Global Settings.
              </p>
            </div>
          )}
        </div>
      </section>

      <ConfirmModal
        open={confirmResetOpen}
        title="Factory Reset (Clear All Local Data)?"
        description="This permanently erases all records across all 12 stores inside BizCoreSuiteDB (inventory, suppliers, POs, sales, proposals, presets, settings, and logs) and restores factory defaults."
        confirmLabel="Confirm Factory Reset"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          void factoryReset();
        }}
      />
    </div>
  );
};
