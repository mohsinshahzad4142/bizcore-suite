import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  HardDrive,
  Menu,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { MODULE_REGISTRY } from '../constants/modules';
import { useBizCore } from '../context/BizCoreContext';
import { ConfirmModal } from './ConfirmModal';
import { BrandLogoMark } from './ModuleIcon';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    settings,
    activeView,
    storageStatus,
    toggleTheme,
    loadSampleData,
    factoryReset,
    isSaving,
  } = useBizCore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const activeViewLabel = (() => {
    if (activeView === 'dashboard') return 'Dashboard Overview';
    if (activeView === 'settings') return 'Global Settings';
    if (activeView === 'backup') return 'Backup & Data';
    const mod = MODULE_REGISTRY.find((m) => m.id === activeView);
    return mod ? mod.name : 'Workspace';
  })();

  const storageLabel =
    storageStatus === 'active'
      ? 'Offline · Local IndexedDB Active'
      : storageStatus === 'fallback'
      ? 'Offline · Session Fallback Active'
      : storageStatus === 'connecting'
      ? 'Connecting Local Storage...'
      : 'IndexedDB Attention Needed';

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
        {/* Zone 1: Brand Lockup & Active Context */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="focus-accent flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <BrandLogoMark
              logoDataUrl={settings.logoDataUrl}
              businessName={settings.businessName}
              sizeClass="w-7 h-7"
            />
          </div>

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="truncate font-display font-semibold text-slate-900 dark:text-slate-100">
              {settings.businessName || 'BizCore Suite'}
            </span>
            <span className="hidden text-slate-300 dark:text-slate-700 sm:inline" aria-hidden="true">
              /
            </span>
            <span className="hidden truncate text-slate-500 dark:text-slate-400 sm:inline">
              {activeViewLabel}
            </span>
          </div>
        </div>

        {/* Zone 2: Local IndexedDB Status (clean unboxed text) */}
        <div className="hidden items-center gap-2 text-xs text-slate-500 dark:text-slate-400 md:flex">
          <HardDrive
            className={`h-3.5 w-3.5 shrink-0 ${
              storageStatus === 'active'
                ? 'text-emerald-600 dark:text-emerald-400'
                : storageStatus === 'error'
                ? 'text-red-600 dark:text-red-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">{isSaving ? 'Saving locally...' : storageLabel}</span>
        </div>

        {/* Zone 3: Theme Switch & Workspace Actions */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="focus-accent flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--brand-accent-contrast)',
              }}
            >
              <span>Workspace Actions</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void loadSampleData();
                  }}
                  className="focus-accent flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span>Load Demo Data</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmResetOpen(true);
                  }}
                  className="focus-accent flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Reset App</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <ConfirmModal
        open={confirmResetOpen}
        title="Factory Reset BizCore Suite?"
        description="This clears all local IndexedDB stores (business profile, logo, module configurations, and activity logs) and restores factory defaults. Export a JSON backup first if you want to keep your data."
        confirmLabel="Clear All Local Data"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          void factoryReset();
        }}
      />
    </>
  );
};
