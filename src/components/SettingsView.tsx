import React, { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import {
  ACCENT_PRESETS,
  CURRENCIES,
  DATE_FORMATS,
  MODULE_REGISTRY,
} from '../constants/modules';
import { useBizCore } from '../context/BizCoreContext';
import {
  BusinessSettings,
  CurrencyCode,
  DateFormatOption,
  ModuleId,
  ThemeMode,
} from '../types/bizcore';
import { formatDateByPreference } from '../utils/formatting';
import { compressLogoFileToDataUrl } from '../utils/imageCompression';
import { BrandLogoMark, ModuleIcon } from './ModuleIcon';

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, pushToast, isSaving } = useBizCore();
  const [draft, setDraft] = useState<BusinessSettings>(settings);
  const [logoProcessing, setLogoProcessing] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync draft when IndexedDB settings change externally (e.g., Demo load, Backup restore, Reset)
  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const hasUnsavedTextChanges =
    draft.businessName !== settings.businessName ||
    draft.tagline !== settings.tagline ||
    draft.email !== settings.email ||
    draft.phone !== settings.phone ||
    draft.address !== settings.address ||
    draft.website !== settings.website ||
    draft.currency !== settings.currency ||
    draft.dateFormat !== settings.dateFormat ||
    draft.defaultTaxRate !== settings.defaultTaxRate ||
    draft.allowNegativeStock !== settings.allowNegativeStock ||
    draft.brandAccentColor !== settings.brandAccentColor ||
    draft.theme !== settings.theme;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = draft.businessName.trim() || 'BizCore Suite';
    const cleanedTax = Number.isFinite(draft.defaultTaxRate)
      ? Math.min(100, Math.max(0, draft.defaultTaxRate))
      : 0;

    const ok = await updateSettings(
      {
        ...draft,
        businessName: cleanedName,
        defaultTaxRate: cleanedTax,
      },
      {
        actionType: 'SETTINGS_UPDATED',
        area: 'Global Settings',
        details: `Saved profile & localization for "${cleanedName}" (${draft.currency}, ${cleanedTax}% tax).`,
      }
    );

    if (ok) {
      pushToast({
        type: 'success',
        title: 'Global Settings Saved',
        description: 'Changes persisted to IndexedDB and applied across the app.',
      });
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    setLogoProcessing(true);

    try {
      const { dataUrl, sizeBytes } = await compressLogoFileToDataUrl(file);
      const nextSettings: BusinessSettings = {
        ...draft,
        logoDataUrl: dataUrl,
      };
      setDraft(nextSettings);

      const ok = await updateSettings(nextSettings, {
        actionType: 'LOGO_UPDATED',
        area: 'White-Label Branding',
        details: `Uploaded compressed business logo (${Math.round(sizeBytes / 1024)} KB).`,
      });

      if (ok) {
        pushToast({
          type: 'success',
          title: 'Business Logo Updated',
          description: 'Compressed logo saved locally in IndexedDB.',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Logo upload failed.';
      setLogoError(msg);
      pushToast({
        type: 'error',
        title: 'Logo Upload Failed',
        description: msg,
      });
    } finally {
      setLogoProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveLogo = async () => {
    const nextSettings: BusinessSettings = {
      ...draft,
      logoDataUrl: null,
    };
    setDraft(nextSettings);
    setLogoError(null);

    const ok = await updateSettings(nextSettings, {
      actionType: 'LOGO_UPDATED',
      area: 'White-Label Branding',
      details: 'Removed custom business logo and restored default emblem.',
    });

    if (ok) {
      pushToast({
        type: 'info',
        title: 'Logo Removed',
        description: 'Default business emblem restored.',
      });
    }
  };

  const handleImmediateModuleToggle = async (moduleId: ModuleId) => {
    const nextVal = !draft.enabledModules[moduleId];
    const modDef = MODULE_REGISTRY.find((m) => m.id === moduleId);
    const nextSettings: BusinessSettings = {
      ...draft,
      enabledModules: {
        ...draft.enabledModules,
        [moduleId]: nextVal,
      },
    };
    setDraft(nextSettings);

    const ok = await updateSettings(nextSettings, {
      actionType: 'MODULE_TOGGLED',
      area: 'Modules',
      details: `${nextVal ? 'Enabled' : 'Disabled'} ${modDef?.name ?? moduleId}.`,
    });

    if (ok) {
      pushToast({
        type: 'success',
        title: `${modDef?.shortName ?? moduleId} ${nextVal ? 'Enabled' : 'Disabled'}`,
        description: nextVal
          ? 'Added to sidebar Modules navigation.'
          : 'Removed from sidebar Modules navigation.',
      });
    }
  };

  const handleAccentSelect = async (hex: string) => {
    const nextSettings: BusinessSettings = {
      ...draft,
      brandAccentColor: hex,
    };
    setDraft(nextSettings);
    await updateSettings(nextSettings, {
      actionType: 'SETTINGS_UPDATED',
      area: 'Appearance',
      details: `Updated brand accent color to ${hex}.`,
    });
  };

  const handleThemeSelect = async (theme: ThemeMode) => {
    const nextSettings: BusinessSettings = {
      ...draft,
      theme,
    };
    setDraft(nextSettings);
    await updateSettings(nextSettings, {
      actionType: 'SETTINGS_UPDATED',
      area: 'Appearance',
      details: `Set interface theme to ${theme === 'dark' ? 'Dark Mode' : 'Light Mode'}.`,
    });
  };

  return (
    <form onSubmit={handleSaveProfile} className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Global White-Label Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Single source of truth for branding, currency, tax rate, and active modules.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {hasUnsavedTextChanges && (
            <button
              type="button"
              onClick={() => setDraft(settings)}
              className="focus-accent flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Discard</span>
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="focus-accent flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: 'var(--brand-accent-contrast)',
            }}
          >
            <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isSaving ? 'Saving...' : 'Save Global Settings'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Business Logo & Brand Identity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Business Identity &amp; Logo
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Uploaded logos are automatically resized and compressed client-side to Base64 for fast
            offline IndexedDB storage.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 space-y-6">
          {/* Logo Upload Control */}
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-center">
            <BrandLogoMark
              logoDataUrl={draft.logoDataUrl}
              businessName={draft.businessName}
              sizeClass="w-16 h-16"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Business Logo
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                PNG, JPEG, WebP, or SVG. Rendered in the sidebar, header, and future invoices.
              </p>
              {logoError && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                  {logoError}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => void handleLogoUpload(e)}
                className="sr-only"
                id="business-logo-input"
              />
              <button
                type="button"
                disabled={logoProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="focus-accent flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                {draft.logoDataUrl ? (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{logoProcessing ? 'Compressing...' : 'Upload Logo'}</span>
              </button>
              {draft.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => void handleRemoveLogo()}
                  className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove Logo</span>
                </button>
              )}
            </div>
          </div>

          {/* Profile Fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="businessName"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Business Name
              </label>
              <input
                id="businessName"
                type="text"
                required
                value={draft.businessName}
                onChange={(e) => setDraft({ ...draft, businessName: e.target.value })}
                placeholder="e.g., Meridian Supply Co."
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="tagline"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tagline
              </label>
              <input
                id="tagline"
                type="text"
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                placeholder="Short company descriptor or operational slogan"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Business Email
              </label>
              <input
                id="email"
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                placeholder="ops@company.com"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Phone Number
              </label>
              <input
                id="phone"
                type="tel"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                placeholder="+1 (555) 000-0000"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="website"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Website
              </label>
              <input
                id="website"
                type="url"
                value={draft.website}
                onChange={(e) => setDraft({ ...draft, website: e.target.value })}
                placeholder="https://example.com"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="address"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Business Address
              </label>
              <input
                id="address"
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                placeholder="Street, Suite, City, Country"
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Regional, Currency & Tax Configuration */}
      <section className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 dark:border-slate-800 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Fiscal &amp; Formatting Defaults
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Shared currency, date formatting, and tax rates consumed by POS, Proposals, and ROI
            modules.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="currency"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Currency
              </label>
              <select
                id="currency"
                value={draft.currency}
                onChange={(e) =>
                  setDraft({ ...draft, currency: e.target.value as CurrencyCode })
                }
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="dateFormat"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Date Format
              </label>
              <select
                id="dateFormat"
                value={draft.dateFormat}
                onChange={(e) =>
                  setDraft({ ...draft, dateFormat: e.target.value as DateFormatOption })
                }
                className="focus-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {DATE_FORMATS.map((fmt) => (
                  <option key={fmt.value} value={fmt.value}>
                    {fmt.label}
                  </option>
                ))}
              </select>
              <p className="tabular-nums mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Preview: {formatDateByPreference(new Date().toISOString(), draft.dateFormat)}
              </p>
            </div>

            <div>
              <label
                htmlFor="defaultTaxRate"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Default Tax Rate (%)
              </label>
              <input
                id="defaultTaxRate"
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={draft.defaultTaxRate}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultTaxRate: e.target.value === '' ? 0 : parseFloat(e.target.value),
                  })
                }
                className="focus-accent tabular-nums mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                POS Insufficient Stock Guard
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {draft.allowNegativeStock
                  ? 'Warning only: POS allows checkout even when item quantity exceeds stockQty.'
                  : 'Strict enforcement: POS blocks checkout if requested quantity exceeds stockQty.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!draft.allowNegativeStock}
              aria-label="Toggle strict stock enforcement in POS"
              onClick={() => {
                const nextSettings = {
                  ...draft,
                  allowNegativeStock: !draft.allowNegativeStock,
                };
                setDraft(nextSettings);
                void updateSettings(nextSettings, {
                  actionType: 'SETTINGS_UPDATED',
                  area: 'POS Stock Policy',
                  details: nextSettings.allowNegativeStock
                    ? 'Set POS stock guard to warn-only (allows negative stock).'
                    : 'Set POS stock guard to strict block on insufficient stock.',
                });
              }}
              className="focus-accent flex shrink-0 items-center gap-2.5 rounded-lg py-1 text-xs font-medium"
            >
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  !draft.allowNegativeStock ? '' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                style={
                  !draft.allowNegativeStock ? { backgroundColor: 'var(--brand-accent)' } : undefined
                }
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    !draft.allowNegativeStock ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </span>
              <span className="text-slate-700 dark:text-slate-300">
                {!draft.allowNegativeStock ? 'Block Sale' : 'Warn Only'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Brand Accent & Theme */}
      <section className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 dark:border-slate-800 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Brand Accent &amp; Theme
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Accent color immediately updates primary buttons, active sidebar items, and focus rings.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Brand Accent Color
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {ACCENT_PRESETS.map((preset) => {
                const selected =
                  draft.brandAccentColor.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => void handleAccentSelect(preset.hex)}
                    title={`${preset.name} (${preset.hex})`}
                    className={`focus-accent flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-50 text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full"
                      style={{ backgroundColor: preset.hex }}
                    >
                      {selected && <Check className="h-2.5 w-2.5 text-white" aria-hidden="true" />}
                    </span>
                    <span>{preset.name}</span>
                  </button>
                );
              })}

              <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800">
                <input
                  type="color"
                  value={draft.brandAccentColor}
                  onChange={(e) => void handleAccentSelect(e.target.value)}
                  className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                  aria-label="Custom brand accent color"
                />
                <span className="font-mono uppercase">{draft.brandAccentColor}</span>
              </label>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Interface Color Mode
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => void handleThemeSelect('light')}
                className={`focus-accent rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
                  draft.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Light Mode (Default)
              </button>
              <button
                type="button"
                onClick={() => void handleThemeSelect('dark')}
                className={`focus-accent rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
                  draft.theme === 'dark'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Dark Mode
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Module Enable/Disable Switches */}
      <section className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 dark:border-slate-800 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Module Registry Switches
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Enable or disable Phase 2 and Phase 3 modules. Enabled modules appear immediately in the
            left sidebar.
          </p>
        </div>

        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          {MODULE_REGISTRY.map((mod) => {
            const enabled = Boolean(draft.enabledModules[mod.id]);
            return (
              <div
                key={mod.id}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    style={
                      enabled
                        ? {
                            backgroundColor: 'var(--brand-accent-soft)',
                            color: 'var(--brand-accent)',
                          }
                        : undefined
                    }
                  >
                    <ModuleIcon name={mod.iconName} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {mod.name}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {mod.phase} Module
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {mod.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${mod.name}`}
                  onClick={() => void handleImmediateModuleToggle(mod.id)}
                  className="focus-accent shrink-0 rounded-full p-0.5"
                >
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      enabled ? '' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    style={enabled ? { backgroundColor: 'var(--brand-accent)' } : undefined}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </form>
  );
};
