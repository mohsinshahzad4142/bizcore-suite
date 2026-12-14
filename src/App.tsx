/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { BackupDataView } from './components/BackupDataView';
import { CalculatorView } from './components/calculator/CalculatorView';
import { ToastContainer } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { Header } from './components/Header';
import { InventoryView } from './components/inventory/InventoryView';
import { PosView } from './components/pos/PosView';
import { ProposalsView } from './components/proposals/ProposalsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { WatermarkStudioView } from './components/studio/WatermarkStudioView';
import { BizCoreProvider, useBizCore } from './context/BizCoreContext';

const BizCoreShell: React.FC = () => {
  const {
    activeView,
    isHydrated,
    storageStatus,
    storageError,
    toasts,
    dismissToast,
  } = useBizCore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('bizcore_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('bizcore_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage preference error
      }
      return next;
    });
  };

  const renderActiveView = () => {
    if (!isHydrated) {
      return (
        <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
          <div className="h-16 w-2/3 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
      );
    }

    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'settings':
        return <SettingsView />;
      case 'backup':
        return <BackupDataView />;
      case 'inventory-po':
        return <InventoryView />;
      case 'pos-billing':
        return <PosView />;
      case 'proposal-builder':
        return <ProposalsView />;
      case 'roi-calculator':
        return <CalculatorView />;
      case 'image-watermark':
        return <WatermarkStudioView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        {(storageStatus === 'fallback' || storageStatus === 'error') && storageError && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:px-6">
            <div className="mx-auto flex max-w-7xl items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Local IndexedDB notice: {storageError} Changes remain active for this session;
                export a JSON backup if using restricted browsing mode.
              </span>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {renderActiveView()}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <BizCoreProvider>
      <BizCoreShell />
    </BizCoreProvider>
  );
}
