import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  MODULE_REGISTRY,
  createDefaultModuleMetaList,
  createDefaultSettings,
} from '../constants/modules';
import {
  CompleteSaleInput,
  adjustProductStockInDB,
  completePosSaleInDB,
  deleteCalculatorPresetFromDB,
  deleteProductFromDB,
  deleteProposalFromDB,
  deleteRateCardServiceFromDB,
  deleteSupplierFromDB,
  deleteWatermarkPresetFromDB,
  exportMasterBackupFromDB,
  factoryResetDatabase,
  getStorageStatsFromDB,
  initializeDatabase,
  loadSampleBusinessDataInDB,
  logBatchWatermarkExport,
  receivePurchaseOrderInDB,
  restoreMasterBackupToDB,
  saveCalculatorPresetToDB,
  saveModuleMetaToDB,
  saveProductWithMovement,
  saveProposalToDB,
  savePurchaseOrderToDB,
  saveRateCardServiceToDB,
  saveSettingsToDB,
  saveSupplierToDB,
  saveWatermarkPresetToDB,
  updateProposalStatusInDB,
  validateBackupPayload,
} from '../storage/db';
import {
  ActiveView,
  ActivityActionType,
  ActivityLogEntry,
  BackupPayload,
  BusinessSettings,
  CalculatorPreset,
  FutureModuleMeta,
  ModuleId,
  Product,
  Proposal,
  ProposalStatus,
  PurchaseOrder,
  RateCardService,
  SaleRecord,
  StockMovement,
  StorageHealthStatus,
  StorageStats,
  Supplier,
  ThemeMode,
  ToastMessage,
  WatermarkPreset,
} from '../types/bizcore';
import { applyBrandAccentTokens, applyThemeClass } from '../utils/formatting';

interface BizCoreContextValue {
  settings: BusinessSettings;
  activityLog: ActivityLogEntry[];
  moduleMeta: FutureModuleMeta[];
  products: Product[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  sales: SaleRecord[];
  stockMovements: StockMovement[];
  rateCardServices: RateCardService[];
  proposals: Proposal[];
  calculatorPresets: CalculatorPreset[];
  watermarkPresets: WatermarkPreset[];
  storageStatus: StorageHealthStatus;
  storageError: string | null;
  storageStats: StorageStats | null;
  isHydrated: boolean;
  isSaving: boolean;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  inventoryLowStockPreset: boolean;
  setInventoryLowStockPreset: (val: boolean) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  updateSettings: (
    next: BusinessSettings,
    logInfo?: { actionType: ActivityActionType; area: string; details: string }
  ) => Promise<boolean>;
  toggleModule: (moduleId: ModuleId, nextEnabled?: boolean) => Promise<boolean>;
  toggleTheme: () => Promise<void>;
  updateModuleConfig: (
    moduleId: ModuleId,
    patch: Partial<Pick<FutureModuleMeta, 'recordPrefix' | 'notes'>>
  ) => Promise<boolean>;
  saveProduct: (
    input: Omit<Product, 'id' | 'updatedAt'> & { id?: string },
    reasonNote?: string
  ) => Promise<boolean>;
  adjustProductStock: (productId: string, qtyChange: number, reason: string) => Promise<boolean>;
  deleteProduct: (productId: string) => Promise<boolean>;
  saveSupplier: (input: Omit<Supplier, 'id'> & { id?: string }) => Promise<Supplier | null>;
  deleteSupplier: (supplierId: string) => Promise<boolean>;
  savePurchaseOrder: (
    po: Omit<PurchaseOrder, 'id' | 'createdAt' | 'receivedAt'> & {
      id?: string;
      createdAt?: string;
      receivedAt?: string | null;
    }
  ) => Promise<PurchaseOrder | null>;
  receivePurchaseOrder: (poId: string) => Promise<boolean>;
  completePosSale: (input: CompleteSaleInput) => Promise<SaleRecord | null>;
  saveRateCardService: (
    input: Omit<RateCardService, 'id'> & { id?: string }
  ) => Promise<RateCardService | null>;
  deleteRateCardService: (serviceId: string) => Promise<boolean>;
  saveProposal: (
    input: Omit<Proposal, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ) => Promise<Proposal | null>;
  updateProposalStatus: (proposalId: string, status: ProposalStatus) => Promise<boolean>;
  deleteProposal: (proposalId: string) => Promise<boolean>;
  saveCalculatorPreset: (
    input: Omit<CalculatorPreset, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ) => Promise<CalculatorPreset | null>;
  deleteCalculatorPreset: (presetId: string) => Promise<boolean>;
  saveWatermarkPreset: (
    input: Omit<WatermarkPreset, 'id'> & { id?: string }
  ) => Promise<WatermarkPreset | null>;
  deleteWatermarkPreset: (presetId: string) => Promise<boolean>;
  recordWatermarkExport: (imageCount: number, format: string) => Promise<void>;
  exportBackup: () => Promise<BackupPayload | null>;
  validateAndRestoreBackup: (rawJsonText: string) => Promise<boolean>;
  loadSampleData: () => Promise<boolean>;
  factoryReset: () => Promise<boolean>;
  refreshStats: () => Promise<void>;
}

const BizCoreContext = createContext<BizCoreContextValue | null>(null);

export const BizCoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<BusinessSettings>(() => createDefaultSettings());
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [moduleMeta, setModuleMeta] = useState<FutureModuleMeta[]>(() =>
    createDefaultModuleMetaList()
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [rateCardServices, setRateCardServices] = useState<RateCardService[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [calculatorPresets, setCalculatorPresets] = useState<CalculatorPreset[]>([]);
  const [watermarkPresets, setWatermarkPresets] = useState<WatermarkPreset[]>([]);

  const [storageStatus, setStorageStatus] = useState<StorageHealthStatus>('connecting');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [inventoryLowStockPreset, setInventoryLowStockPreset] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshStats = useCallback(async () => {
    const stats = await getStorageStatsFromDB();
    setStorageStats(stats);
  }, []);

  useEffect(() => {
    applyBrandAccentTokens(settings.brandAccentColor);
    applyThemeClass(settings.theme);
  }, [settings.brandAccentColor, settings.theme]);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const result = await initializeDatabase();
      if (!active) return;

      if (result.data) {
        setSettings(result.data.settings);
        setActivityLog(result.data.activityLog);
        setModuleMeta(result.data.moduleMeta);
        setProducts(result.data.products);
        setSuppliers(result.data.suppliers);
        setPurchaseOrders(result.data.purchaseOrders);
        setSales(result.data.sales);
        setStockMovements(result.data.stockMovements);
        setRateCardServices(result.data.rateCardServices);
        setProposals(result.data.proposals);
        setCalculatorPresets(result.data.calculatorPresets);
        setWatermarkPresets(result.data.watermarkPresets);
      }

      if (result.usedFallback) {
        setStorageStatus('fallback');
        setStorageError(result.error ?? 'Running in temporary memory fallback.');
      } else if (result.ok) {
        setStorageStatus('active');
        setStorageError(null);
      } else {
        setStorageStatus('error');
        setStorageError(result.error ?? 'IndexedDB initialization error.');
      }

      const stats = await getStorageStatsFromDB();
      if (active) {
        setStorageStats(stats);
        setIsHydrated(true);
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback(
    async (
      next: BusinessSettings,
      logInfo?: { actionType: ActivityActionType; area: string; details: string }
    ): Promise<boolean> => {
      setIsSaving(true);
      const result = await saveSettingsToDB(
        next,
        logInfo ?? {
          actionType: 'SETTINGS_UPDATED',
          area: 'Global Settings',
          details: `Updated workspace configuration for "${next.businessName}".`,
        }
      );
      setIsSaving(false);

      if (result.ok && result.data) {
        setSettings(result.data.settings);
        setModuleMeta(result.data.moduleMeta);
        if (result.data.newLog) {
          setActivityLog((prev) => [result.data!.newLog!, ...prev]);
        }
        setStorageStatus(result.usedFallback ? 'fallback' : 'active');
        void refreshStats();
        return true;
      }

      setStorageStatus('error');
      setStorageError(result.error ?? 'Failed to save settings.');
      pushToast({
        type: 'error',
        title: 'Save Failed',
        description: result.error ?? 'Could not write settings to IndexedDB.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const toggleModule = useCallback(
    async (moduleId: ModuleId, nextEnabled?: boolean): Promise<boolean> => {
      const currentEnabled = Boolean(settings.enabledModules[moduleId]);
      const targetEnabled = nextEnabled !== undefined ? nextEnabled : !currentEnabled;
      const modDef = MODULE_REGISTRY.find((m) => m.id === moduleId);
      const modName = modDef ? modDef.name : moduleId;

      const updatedSettings: BusinessSettings = {
        ...settings,
        enabledModules: {
          ...settings.enabledModules,
          [moduleId]: targetEnabled,
        },
      };

      const ok = await updateSettings(updatedSettings, {
        actionType: 'MODULE_TOGGLED',
        area: 'Modules',
        details: `${targetEnabled ? 'Enabled' : 'Disabled'} ${modName} (${modDef?.phase ?? 'Module'}).`,
      });

      if (ok) {
        if (!targetEnabled && activeView === moduleId) {
          setActiveView('dashboard');
        }
        pushToast({
          type: 'success',
          title: targetEnabled ? `${modName} Activated` : `${modName} Disabled`,
          description: targetEnabled
            ? 'Module tab is now active in the sidebar navigation.'
            : 'Module tab removed from sidebar; IndexedDB data remains intact.',
        });
      }

      return ok;
    },
    [activeView, pushToast, settings, updateSettings]
  );

  const toggleTheme = useCallback(async () => {
    const nextTheme: ThemeMode = settings.theme === 'dark' ? 'light' : 'dark';
    const ok = await updateSettings(
      { ...settings, theme: nextTheme },
      {
        actionType: 'SETTINGS_UPDATED',
        area: 'Appearance',
        details: `Switched interface theme to ${nextTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}.`,
      }
    );
    if (ok) {
      pushToast({
        type: 'info',
        title: `${nextTheme === 'dark' ? 'Dark' : 'Light'} Mode Enabled`,
        description: 'Theme preference saved to IndexedDB.',
      });
    }
  }, [pushToast, settings, updateSettings]);

  const updateModuleConfig = useCallback(
    async (
      moduleId: ModuleId,
      patch: Partial<Pick<FutureModuleMeta, 'recordPrefix' | 'notes'>>
    ): Promise<boolean> => {
      setIsSaving(true);
      const result = await saveModuleMetaToDB(moduleId, patch);
      setIsSaving(false);

      if (result.ok && result.data) {
        setModuleMeta((prev) =>
          prev.map((m) => (m.moduleId === moduleId ? result.data!.moduleMeta : m))
        );
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: 'Module Slot Updated',
          description: 'Configuration saved to future_modules_meta in IndexedDB.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Module Update Failed',
        description: result.error ?? 'Could not update module metadata.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  /* ---------------- Phase 2 Actions ---------------- */

  const saveProduct = useCallback(
    async (
      input: Omit<Product, 'id' | 'updatedAt'> & { id?: string },
      reasonNote?: string
    ): Promise<boolean> => {
      setIsSaving(true);
      const result = await saveProductWithMovement(input, reasonNote);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.product;
        setProducts((prev) => {
          const exists = prev.some((p) => p.id === saved.id);
          const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
          return next.sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
        });
        if (result.data.movement) {
          setStockMovements((prev) => [result.data!.movement!, ...prev]);
        }
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: input.id ? 'Product Updated' : 'Product Added',
          description: `${saved.sku} · ${saved.name} saved to IndexedDB.`,
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Product Save Failed',
        description: result.error ?? 'Could not write product record.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const adjustProductStock = useCallback(
    async (productId: string, qtyChange: number, reason: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await adjustProductStockInDB(productId, qtyChange, reason);
      setIsSaving(false);

      if (result.ok && result.data) {
        const updated = result.data.product;
        setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setStockMovements((prev) => [result.data!.movement, ...prev]);
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: 'Stock Adjusted',
          description: `${updated.name}: ${result.data.movement.beforeQty} → ${updated.stockQty} ${updated.unit}.`,
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Adjustment Blocked',
        description: result.error ?? 'Unable to adjust stock.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const deleteProduct = useCallback(
    async (productId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await deleteProductFromDB(productId);
      setIsSaving(false);

      if (result.ok && result.data) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'info',
          title: 'Product Deleted',
          description: 'SKU removed from local inventory store.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Delete Failed',
        description: result.error ?? 'Unable to delete product.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const saveSupplier = useCallback(
    async (input: Omit<Supplier, 'id'> & { id?: string }): Promise<Supplier | null> => {
      setIsSaving(true);
      const result = await saveSupplierToDB(input);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.supplier;
        setSuppliers((prev) => {
          const exists = prev.some((s) => s.id === saved.id);
          const next = exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved];
          return next.sort((a, b) => a.name.localeCompare(b.name));
        });
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: input.id ? 'Supplier Updated' : 'Supplier Added',
          description: `"${saved.name}" saved to IndexedDB.`,
        });
        return saved;
      }

      pushToast({
        type: 'error',
        title: 'Supplier Save Failed',
        description: result.error ?? 'Could not save supplier.',
      });
      return null;
    },
    [pushToast, refreshStats]
  );

  const deleteSupplier = useCallback(
    async (supplierId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await deleteSupplierFromDB(supplierId);
      setIsSaving(false);

      if (result.ok && result.data) {
        setSuppliers((prev) => prev.filter((s) => s.id !== supplierId));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'info',
          title: 'Supplier Removed',
          description: 'Supplier deleted from directory.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Delete Failed',
        description: result.error ?? 'Unable to delete supplier.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const savePurchaseOrder = useCallback(
    async (
      po: Omit<PurchaseOrder, 'id' | 'createdAt' | 'receivedAt'> & {
        id?: string;
        createdAt?: string;
        receivedAt?: string | null;
      }
    ): Promise<PurchaseOrder | null> => {
      setIsSaving(true);
      const result = await savePurchaseOrderToDB(po);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.purchaseOrder;
        setPurchaseOrders((prev) => {
          const exists = prev.some((p) => p.id === saved.id);
          return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
        });
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: `${saved.poNumber} Saved`,
          description: `Purchase Order saved as ${saved.status}.`,
        });
        return saved;
      }

      pushToast({
        type: 'error',
        title: 'PO Save Failed',
        description: result.error ?? 'Could not save Purchase Order.',
      });
      return null;
    },
    [pushToast, refreshStats]
  );

  const receivePurchaseOrder = useCallback(
    async (poId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await receivePurchaseOrderInDB(poId);
      setIsSaving(false);

      if (result.ok && result.data) {
        const { purchaseOrder, updatedProducts, newMovements, newLog } = result.data;
        const prodMap = new Map(updatedProducts.map((p) => [p.id, p]));
        setPurchaseOrders((prev) => prev.map((p) => (p.id === purchaseOrder.id ? purchaseOrder : p)));
        setProducts((prev) => prev.map((p) => prodMap.get(p.id) ?? p));
        setStockMovements((prev) => [...newMovements, ...prev]);
        setActivityLog((prev) => [newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: `${purchaseOrder.poNumber} Received`,
          description: `Inventory replenished for ${updatedProducts.length} product(s).`,
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Receive Failed',
        description: result.error ?? 'Could not receive Purchase Order.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const completePosSale = useCallback(
    async (input: CompleteSaleInput): Promise<SaleRecord | null> => {
      setIsSaving(true);
      const result = await completePosSaleInDB(input, settings.allowNegativeStock);
      setIsSaving(false);

      if (result.ok && result.data) {
        const { sale, updatedProducts, newMovements, newLog } = result.data;
        const prodMap = new Map(updatedProducts.map((p) => [p.id, p]));
        setProducts((prev) => prev.map((p) => prodMap.get(p.id) ?? p));
        setSales((prev) => [sale, ...prev]);
        setStockMovements((prev) => [...newMovements, ...prev]);
        setActivityLog((prev) => [newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: `Sale ${sale.invoiceNumber} Completed`,
          description: 'Inventory deducted and receipt generated.',
        });
        return sale;
      }

      pushToast({
        type: 'error',
        title: 'Checkout Blocked',
        description: result.error ?? 'Unable to complete POS sale.',
      });
      return null;
    },
    [pushToast, refreshStats, settings.allowNegativeStock]
  );

  /* ---------------- Phase 3 Actions ---------------- */

  const saveRateCardService = useCallback(
    async (
      input: Omit<RateCardService, 'id'> & { id?: string }
    ): Promise<RateCardService | null> => {
      setIsSaving(true);
      const result = await saveRateCardServiceToDB(input);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.service;
        setRateCardServices((prev) => {
          const exists = prev.some((s) => s.id === saved.id);
          const next = exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved];
          return next.sort((a, b) => a.name.localeCompare(b.name));
        });
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: input.id ? 'Service Updated' : 'Service Added',
          description: `"${saved.name}" saved to Rate Card Catalog.`,
        });
        return saved;
      }

      pushToast({
        type: 'error',
        title: 'Rate Card Save Failed',
        description: result.error ?? 'Could not save rate card service.',
      });
      return null;
    },
    [pushToast, refreshStats]
  );

  const deleteRateCardService = useCallback(
    async (serviceId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await deleteRateCardServiceFromDB(serviceId);
      setIsSaving(false);

      if (result.ok && result.data) {
        setRateCardServices((prev) => prev.filter((s) => s.id !== serviceId));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'info',
          title: 'Service Removed',
          description: 'Deleted service from Rate Card Catalog.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Delete Failed',
        description: result.error ?? 'Unable to delete rate card service.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const saveProposal = useCallback(
    async (
      input: Omit<Proposal, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
    ): Promise<Proposal | null> => {
      setIsSaving(true);
      const result = await saveProposalToDB(input);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.proposal;
        setProposals((prev) => {
          const exists = prev.some((p) => p.id === saved.id);
          return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
        });
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: `${saved.proposalNumber} Saved`,
          description: `Proposal for ${saved.clientCompany || saved.clientName} saved (${saved.status}).`,
        });
        return saved;
      }

      pushToast({
        type: 'error',
        title: 'Proposal Save Failed',
        description: result.error ?? 'Could not save proposal.',
      });
      return null;
    },
    [pushToast, refreshStats]
  );

  const updateProposalStatus = useCallback(
    async (proposalId: string, status: ProposalStatus): Promise<boolean> => {
      setIsSaving(true);
      const result = await updateProposalStatusInDB(proposalId, status);
      setIsSaving(false);

      if (result.ok && result.data) {
        const updated = result.data.proposal;
        setProposals((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: `${updated.proposalNumber} Updated`,
          description: `Proposal status marked as ${status}.`,
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Status Update Failed',
        description: result.error ?? 'Could not update proposal status.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const deleteProposal = useCallback(
    async (proposalId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await deleteProposalFromDB(proposalId);
      setIsSaving(false);

      if (result.ok && result.data) {
        setProposals((prev) => prev.filter((p) => p.id !== proposalId));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'info',
          title: 'Proposal Deleted',
          description: 'Removed proposal from IndexedDB.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Delete Failed',
        description: result.error ?? 'Unable to delete proposal.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const saveCalculatorPreset = useCallback(
    async (
      input: Omit<CalculatorPreset, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
    ): Promise<CalculatorPreset | null> => {
      setIsSaving(true);
      const result = await saveCalculatorPresetToDB(input);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.preset;
        setCalculatorPresets((prev) => {
          const exists = prev.some((p) => p.id === saved.id);
          return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
        });
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: 'Scenario Saved',
          description: `"${saved.presetName}" saved to local scenarios.`,
        });
        return saved;
      }

      pushToast({
        type: 'error',
        title: 'Scenario Save Failed',
        description: result.error ?? 'Could not save calculator scenario.',
      });
      return null;
    },
    [pushToast, refreshStats]
  );

  const deleteCalculatorPreset = useCallback(
    async (presetId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await deleteCalculatorPresetFromDB(presetId);
      setIsSaving(false);

      if (result.ok && result.data) {
        setCalculatorPresets((prev) => prev.filter((p) => p.id !== presetId));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'info',
          title: 'Scenario Deleted',
          description: 'Removed saved calculator scenario.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Delete Failed',
        description: result.error ?? 'Could not delete scenario.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const saveWatermarkPreset = useCallback(
    async (input: Omit<WatermarkPreset, 'id'> & { id?: string }): Promise<WatermarkPreset | null> => {
      setIsSaving(true);
      const result = await saveWatermarkPresetToDB(input);
      setIsSaving(false);

      if (result.ok && result.data) {
        const saved = result.data.preset;
        setWatermarkPresets((prev) => {
          const exists = prev.some((p) => p.id === saved.id);
          const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
          return next.sort((a, b) => a.name.localeCompare(b.name));
        });
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'success',
          title: 'Preset Saved',
          description: `Watermark preset "${saved.name}" saved to IndexedDB.`,
        });
        return saved;
      }

      pushToast({
        type: 'error',
        title: 'Preset Save Failed',
        description: result.error ?? 'Could not save watermark preset.',
      });
      return null;
    },
    [pushToast, refreshStats]
  );

  const deleteWatermarkPreset = useCallback(
    async (presetId: string): Promise<boolean> => {
      setIsSaving(true);
      const result = await deleteWatermarkPresetFromDB(presetId);
      setIsSaving(false);

      if (result.ok && result.data) {
        setWatermarkPresets((prev) => prev.filter((p) => p.id !== presetId));
        setActivityLog((prev) => [result.data!.newLog, ...prev]);
        void refreshStats();
        pushToast({
          type: 'info',
          title: 'Preset Deleted',
          description: 'Watermark preset removed.',
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Delete Failed',
        description: result.error ?? 'Could not delete watermark preset.',
      });
      return false;
    },
    [pushToast, refreshStats]
  );

  const recordWatermarkExport = useCallback(
    async (imageCount: number, format: string): Promise<void> => {
      const result = await logBatchWatermarkExport(imageCount, format);
      if (result.ok && result.data) {
        setActivityLog((prev) => [result.data!, ...prev]);
        void refreshStats();
      }
    },
    [refreshStats]
  );

  /* ---------------- Backup, Restore, Sample, Reset ---------------- */

  const exportBackup = useCallback(async (): Promise<BackupPayload | null> => {
    setIsSaving(true);
    const result = await exportMasterBackupFromDB();
    setIsSaving(false);

    if (result.ok && result.data) {
      setActivityLog(result.data.data.activity_log);
      void refreshStats();

      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
      const filename = `bizcore-backup-${stamp}.json`;

      const blob = new Blob([JSON.stringify(result.data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      pushToast({
        type: 'success',
        title: 'Master Backup Exported',
        description: `Downloaded ${filename} with all 12 IndexedDB stores.`,
      });
      return result.data;
    }

    pushToast({
      type: 'error',
      title: 'Export Failed',
      description: result.error ?? 'Unable to generate JSON backup.',
    });
    return null;
  }, [pushToast, refreshStats]);

  const validateAndRestoreBackup = useCallback(
    async (rawJsonText: string): Promise<boolean> => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJsonText);
      } catch {
        pushToast({
          type: 'error',
          title: 'Invalid JSON File',
          description: 'The selected file is not valid JSON syntax.',
        });
        return false;
      }

      const validation = validateBackupPayload(parsed);
      if (!validation.valid || !validation.payload) {
        pushToast({
          type: 'error',
          title: 'Backup Validation Failed',
          description: validation.error ?? 'Backup schema mismatch.',
        });
        return false;
      }

      setIsSaving(true);
      const result = await restoreMasterBackupToDB(validation.payload);
      setIsSaving(false);

      if (result.ok && result.data) {
        setSettings(result.data.settings);
        setActivityLog(result.data.activityLog);
        setModuleMeta(result.data.moduleMeta);
        setProducts(result.data.products);
        setSuppliers(result.data.suppliers);
        setPurchaseOrders(result.data.purchaseOrders);
        setSales(result.data.sales);
        setStockMovements(result.data.stockMovements);
        setRateCardServices(result.data.rateCardServices);
        setProposals(result.data.proposals);
        setCalculatorPresets(result.data.calculatorPresets);
        setWatermarkPresets(result.data.watermarkPresets);
        void refreshStats();

        if (
          activeView !== 'dashboard' &&
          activeView !== 'settings' &&
          activeView !== 'backup' &&
          !result.data.settings.enabledModules[activeView]
        ) {
          setActiveView('dashboard');
        }

        pushToast({
          type: 'success',
          title: 'Backup Restored',
          description: `Workspace "${result.data.settings.businessName}" and all stores restored.`,
        });
        return true;
      }

      pushToast({
        type: 'error',
        title: 'Restore Failed',
        description: result.error ?? 'Failed to restore backup into IndexedDB.',
      });
      return false;
    },
    [activeView, pushToast, refreshStats]
  );

  const loadSampleData = useCallback(async (): Promise<boolean> => {
    setIsSaving(true);
    const result = await loadSampleBusinessDataInDB();
    setIsSaving(false);

    if (result.ok && result.data) {
      setSettings(result.data.settings);
      setActivityLog(result.data.activityLog);
      setModuleMeta(result.data.moduleMeta);
      setProducts(result.data.products);
      setSuppliers(result.data.suppliers);
      setPurchaseOrders(result.data.purchaseOrders);
      setSales(result.data.sales);
      setStockMovements(result.data.stockMovements);
      setRateCardServices(result.data.rateCardServices);
      setProposals(result.data.proposals);
      setCalculatorPresets(result.data.calculatorPresets);
      setWatermarkPresets(result.data.watermarkPresets);
      void refreshStats();

      pushToast({
        type: 'success',
        title: 'Sample Business Loaded',
        description:
          'Loaded Meridian Supply Co. across Inventory, POS, Proposals, Calculators, and Watermark presets.',
      });
      return true;
    }

    pushToast({
      type: 'error',
      title: 'Sample Load Failed',
      description: result.error ?? 'Could not seed sample data.',
    });
    return false;
  }, [pushToast, refreshStats]);

  const factoryReset = useCallback(async (): Promise<boolean> => {
    setIsSaving(true);
    const result = await factoryResetDatabase();
    setIsSaving(false);

    if (result.ok && result.data) {
      setSettings(result.data.settings);
      setActivityLog(result.data.activityLog);
      setModuleMeta(result.data.moduleMeta);
      setProducts(result.data.products);
      setSuppliers(result.data.suppliers);
      setPurchaseOrders(result.data.purchaseOrders);
      setSales(result.data.sales);
      setStockMovements(result.data.stockMovements);
      setRateCardServices(result.data.rateCardServices);
      setProposals(result.data.proposals);
      setCalculatorPresets(result.data.calculatorPresets);
      setWatermarkPresets(result.data.watermarkPresets);
      setActiveView('dashboard');
      void refreshStats();

      pushToast({
        type: 'info',
        title: 'Factory Reset Complete',
        description: 'All 12 IndexedDB stores cleared and default BizCore Suite shell restored.',
      });
      return true;
    }

    pushToast({
      type: 'error',
      title: 'Reset Failed',
      description: result.error ?? 'Failed to clear IndexedDB stores.',
    });
    return false;
  }, [pushToast, refreshStats]);

  return (
    <BizCoreContext.Provider
      value={{
        settings,
        activityLog,
        moduleMeta,
        products,
        suppliers,
        purchaseOrders,
        sales,
        stockMovements,
        rateCardServices,
        proposals,
        calculatorPresets,
        watermarkPresets,
        storageStatus,
        storageError,
        storageStats,
        isHydrated,
        isSaving,
        activeView,
        setActiveView,
        inventoryLowStockPreset,
        setInventoryLowStockPreset,
        toasts,
        dismissToast,
        pushToast,
        updateSettings,
        toggleModule,
        toggleTheme,
        updateModuleConfig,
        saveProduct,
        adjustProductStock,
        deleteProduct,
        saveSupplier,
        deleteSupplier,
        savePurchaseOrder,
        receivePurchaseOrder,
        completePosSale,
        saveRateCardService,
        deleteRateCardService,
        saveProposal,
        updateProposalStatus,
        deleteProposal,
        saveCalculatorPreset,
        deleteCalculatorPreset,
        saveWatermarkPreset,
        deleteWatermarkPreset,
        recordWatermarkExport,
        exportBackup,
        validateAndRestoreBackup,
        loadSampleData,
        factoryReset,
        refreshStats,
      }}
    >
      {children}
    </BizCoreContext.Provider>
  );
};

export function useBizCore(): BizCoreContextValue {
  const ctx = useContext(BizCoreContext);
  if (!ctx) {
    throw new Error('useBizCore must be used within a BizCoreProvider.');
  }
  return ctx;
}
