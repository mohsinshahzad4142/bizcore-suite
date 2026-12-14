import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Database, PowerOff, Save } from 'lucide-react';
import { MODULE_REGISTRY } from '../constants/modules';
import { useBizCore } from '../context/BizCoreContext';
import { ModuleId } from '../types/bizcore';
import { formatDateTimeByPreference, getCurrencyMeta } from '../utils/formatting';
import { ModuleIcon } from './ModuleIcon';

interface ModulePreviewViewProps {
  moduleId: ModuleId;
}

export const ModulePreviewView: React.FC<ModulePreviewViewProps> = ({ moduleId }) => {
  const {
    settings,
    moduleMeta,
    setActiveView,
    toggleModule,
    updateModuleConfig,
    isSaving,
  } = useBizCore();

  const modDef = MODULE_REGISTRY.find((m) => m.id === moduleId);
  const metaRecord = moduleMeta.find((m) => m.moduleId === moduleId);
  const currency = getCurrencyMeta(settings.currency);

  const [recordPrefix, setRecordPrefix] = useState(
    metaRecord?.recordPrefix ?? modDef?.defaultPrefix ?? 'MOD-'
  );
  const [notes, setNotes] = useState(metaRecord?.notes ?? '');

  useEffect(() => {
    setRecordPrefix(metaRecord?.recordPrefix ?? modDef?.defaultPrefix ?? 'MOD-');
    setNotes(metaRecord?.notes ?? '');
  }, [metaRecord, modDef, moduleId]);

  if (!modDef) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-600 dark:text-slate-400">Module not found.</p>
      </div>
    );
  }

  const handleSaveSlotMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateModuleConfig(moduleId, {
      recordPrefix: recordPrefix.trim() || modDef.defaultPrefix,
      notes: notes.trim(),
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--brand-accent-soft)',
              color: 'var(--brand-accent)',
            }}
          >
            <ModuleIcon name={modDef.iconName} className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Ready for {modDef.phase}</span>
              <span aria-hidden="true">·</span>
              <span>Active Module Shell</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {modDef.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{modDef.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="focus-accent flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleModule(moduleId, false)}
            className="focus-accent flex min-h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap"
          >
            <PowerOff className="h-4 w-4" aria-hidden="true" />
            <span>Disable Module</span>
          </button>
        </div>
      </div>

      {/* Main Split: Architecture & Inherited Global Context + Persistent Slot Metadata */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Planned Capabilities & Inherited Context */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Planned {modDef.phase} Capabilities
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              This module slot is mounted in the BizCore Suite shell and wired to{' '}
              <code className="font-mono text-xs">future_modules_meta</code>.
            </p>
            <ul className="mt-4 space-y-3">
              {modDef.plannedCapabilities.map((cap, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Inherited Global Settings Context
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Values automatically passed from the single source of truth into this module.
            </p>

            <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Active Business</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {settings.businessName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Currency &amp; Tax Rate
                </dt>
                <dd className="tabular-nums mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {currency.code} ({currency.symbol}) · {settings.defaultTaxRate.toFixed(1)}%
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Reserved IndexedDB Stores
                </dt>
                <dd className="mt-1 font-mono text-xs text-slate-700 dark:text-slate-300">
                  {modDef.reservedStoreNames.join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Slot Activated At</dt>
                <dd className="tabular-nums mt-1 font-mono text-xs text-slate-700 dark:text-slate-300">
                  {formatDateTimeByPreference(metaRecord?.lastActivatedAt, settings.dateFormat)}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Right: Persistent Slot Config Form */}
        <form
          onSubmit={handleSaveSlotMeta}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Pre-Phase Slot Settings
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Saved directly into <code className="font-mono">future_modules_meta</code> and
              included in Master JSON backups.
            </p>

            <div>
              <label
                htmlFor="recordPrefix"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Document / Record Prefix
              </label>
              <input
                id="recordPrefix"
                type="text"
                maxLength={12}
                value={recordPrefix}
                onChange={(e) => setRecordPrefix(e.target.value)}
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="moduleNotes"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Implementation / Rollout Notes
              </label>
              <textarea
                id="moduleNotes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add workflow notes or rollout requirements for this module..."
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="focus-accent mt-6 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: 'var(--brand-accent-contrast)',
            }}
          >
            <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Save Slot Metadata</span>
          </button>
        </form>
      </div>
    </div>
  );
};
