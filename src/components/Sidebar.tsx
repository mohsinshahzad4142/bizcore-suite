import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  LayoutDashboard,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MODULE_REGISTRY } from '../constants/modules';
import { useBizCore } from '../context/BizCoreContext';
import { ActiveView } from '../types/bizcore';
import { BrandLogoMark, ModuleIcon } from './ModuleIcon';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { settings, activeView, setActiveView } = useBizCore();

  const coreNavItems: Array<{
    id: ActiveView;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard Overview',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'settings',
      label: 'Global Settings',
      icon: <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'backup',
      label: 'Backup & Data',
      icon: <Database className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
  ];

  const enabledModules = MODULE_REGISTRY.filter((m) => settings.enabledModules[m.id]);

  const handleSelectView = (view: ActiveView) => {
    setActiveView(view);
    onCloseMobile();
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200 dark:border-slate-800 ${
            isCompact ? 'justify-center px-3' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectView('dashboard')}
            className="focus-accent flex min-w-0 items-center gap-3 rounded-lg text-left"
            title={settings.businessName}
          >
            <BrandLogoMark
              logoDataUrl={settings.logoDataUrl}
              businessName={settings.businessName}
              sizeClass="w-8 h-8"
            />
            {!isCompact && (
              <div className="min-w-0">
                <span className="block truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {settings.businessName || 'BizCore Suite'}
                </span>
                <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                  Business OS Shell
                </span>
              </div>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="focus-accent flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="focus-accent hidden h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:flex"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
          {!isCompact && (
            <p className="mb-2 px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Core System
            </p>
          )}
          <ul className="space-y-1">
            {coreNavItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectView(item.id)}
                    title={isCompact ? item.label : undefined}
                    className={`focus-accent flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                      isCompact ? 'justify-center' : 'justify-start'
                    } ${
                      isActive
                        ? 'text-slate-900 dark:text-slate-50'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--brand-accent-soft)',
                            color: 'var(--brand-accent)',
                          }
                        : undefined
                    }
                  >
                    {item.icon}
                    {!isCompact && <span className="truncate whitespace-nowrap">{item.label}</span>}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Dynamic Modules Section */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            {!isCompact && (
              <div className="mb-2 flex items-center justify-between px-2.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Modules</p>
                <span className="tabular-nums text-xs text-slate-400 dark:text-slate-500">
                  {enabledModules.length}/{MODULE_REGISTRY.length}
                </span>
              </div>
            )}

            {enabledModules.length > 0 ? (
              <ul className="space-y-1">
                {enabledModules.map((mod) => {
                  const isActive = activeView === mod.id;
                  return (
                    <li key={mod.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectView(mod.id)}
                        title={isCompact ? mod.name : undefined}
                        className={`focus-accent flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                          isCompact ? 'justify-center' : 'justify-between'
                        } ${
                          isActive
                            ? 'text-slate-900 dark:text-slate-50'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                        }`}
                        style={
                          isActive
                            ? {
                                backgroundColor: 'var(--brand-accent-soft)',
                                color: 'var(--brand-accent)',
                              }
                            : undefined
                        }
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <ModuleIcon name={mod.iconName} className="h-4 w-4 shrink-0" />
                          {!isCompact && (
                            <span className="truncate whitespace-nowrap">{mod.shortName}</span>
                          )}
                        </span>
                        {!isCompact && (
                          <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                            {mod.phase}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              !isCompact && (
                <div className="px-2.5 py-2">
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    No modules active yet. Enable Phase 2 or 3 slots in Global Settings.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectView('settings')}
                    className="focus-accent mt-2 text-xs font-medium underline-offset-4 hover:underline"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    Configure modules
                  </button>
                </div>
              )
            )}
          </div>
        </nav>

        {/* Bottom Expand / Info Footer */}
        <div className="shrink-0 border-t border-slate-200 p-3 dark:border-slate-800">
          {isCompact ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="focus-accent mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">BizCore Suite v1.0</span>
              <span className="tabular-nums font-mono">{settings.currency}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
