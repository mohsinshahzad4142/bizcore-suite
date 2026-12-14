import {
  APP_VERSION,
  DB_NAME,
  DB_VERSION,
  MODULE_REGISTRY,
  createDefaultModuleMetaList,
  createDefaultSettings,
  createSamplePhase2Dataset,
  createSamplePhase3Dataset,
  createSampleSettings,
} from '../constants/modules';
import {
  ActivityActionType,
  ActivityLogEntry,
  BackupPayload,
  BusinessSettings,
  CalculatorPreset,
  FutureModuleMeta,
  ModuleId,
  PaymentMethod,
  Product,
  Proposal,
  ProposalStatus,
  PurchaseOrder,
  RateCardService,
  SaleItem,
  SaleRecord,
  StockMovement,
  StorageStats,
  Supplier,
  WatermarkPreset,
} from '../types/bizcore';

export const STORES = {
  SETTINGS: 'settings',
  ACTIVITY_LOG: 'activity_log',
  FUTURE_MODULES_META: 'future_modules_meta',
  PRODUCTS: 'products',
  SUPPLIERS: 'suppliers',
  PURCHASE_ORDERS: 'purchase_orders',
  SALES: 'sales',
  STOCK_MOVEMENTS: 'stock_movements',
  RATE_CARD_SERVICES: 'rate_card_services',
  PROPOSALS: 'proposals',
  CALCULATOR_PRESETS: 'calculator_presets',
  WATERMARK_PRESETS: 'watermark_presets',
} as const;

const ALL_STORE_NAMES = [
  STORES.SETTINGS,
  STORES.ACTIVITY_LOG,
  STORES.FUTURE_MODULES_META,
  STORES.PRODUCTS,
  STORES.SUPPLIERS,
  STORES.PURCHASE_ORDERS,
  STORES.SALES,
  STORES.STOCK_MOVEMENTS,
  STORES.RATE_CARD_SERVICES,
  STORES.PROPOSALS,
  STORES.CALCULATOR_PRESETS,
  STORES.WATERMARK_PRESETS,
] as const;

export interface StorageOperationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  usedFallback?: boolean;
}

const memoryFallback = {
  settings: createDefaultSettings(),
  activityLog: [] as ActivityLogEntry[],
  moduleMeta: createDefaultModuleMetaList(),
  products: [] as Product[],
  suppliers: [] as Supplier[],
  purchaseOrders: [] as PurchaseOrder[],
  sales: [] as SaleRecord[],
  stockMovements: [] as StockMovement[],
  rateCardServices: [] as RateCardService[],
  proposals: [] as Proposal[],
  calculatorPresets: [] as CalculatorPreset[],
  watermarkPresets: [] as WatermarkPreset[],
};

let dbInstance: IDBDatabase | null = null;
let fallbackMode = false;

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Opens (or returns cached) IndexedDB connection to BizCoreSuiteDB v2.
 * Preserves existing v1 stores while adding Phase 2 stores cleanly.
 */
export function openBizCoreDB(): Promise<IDBDatabase> {
  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }

  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      fallbackMode = true;
      reject(new Error('IndexedDB is not supported in this browser environment.'));
      return;
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(STORES.ACTIVITY_LOG)) {
          const logStore = db.createObjectStore(STORES.ACTIVITY_LOG, { keyPath: 'id' });
          logStore.createIndex('by_timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.FUTURE_MODULES_META)) {
          db.createObjectStore(STORES.FUTURE_MODULES_META, { keyPath: 'moduleId' });
        }

        if (!db.objectStoreNames.contains(STORES.PRODUCTS)) {
          const prodStore = db.createObjectStore(STORES.PRODUCTS, { keyPath: 'id' });
          prodStore.createIndex('by_sku', 'sku', { unique: false });
          prodStore.createIndex('by_category', 'category', { unique: false });
          prodStore.createIndex('by_supplierId', 'supplierId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.SUPPLIERS)) {
          db.createObjectStore(STORES.SUPPLIERS, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(STORES.PURCHASE_ORDERS)) {
          const poStore = db.createObjectStore(STORES.PURCHASE_ORDERS, { keyPath: 'id' });
          poStore.createIndex('by_status', 'status', { unique: false });
          poStore.createIndex('by_supplierId', 'supplierId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.SALES)) {
          const salesStore = db.createObjectStore(STORES.SALES, { keyPath: 'id' });
          salesStore.createIndex('by_createdAt', 'createdAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.STOCK_MOVEMENTS)) {
          const movStore = db.createObjectStore(STORES.STOCK_MOVEMENTS, { keyPath: 'id' });
          movStore.createIndex('by_productId', 'productId', { unique: false });
          movStore.createIndex('by_createdAt', 'createdAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.RATE_CARD_SERVICES)) {
          db.createObjectStore(STORES.RATE_CARD_SERVICES, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(STORES.PROPOSALS)) {
          const propStore = db.createObjectStore(STORES.PROPOSALS, { keyPath: 'id' });
          propStore.createIndex('by_status', 'status', { unique: false });
          propStore.createIndex('by_createdAt', 'createdAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.CALCULATOR_PRESETS)) {
          db.createObjectStore(STORES.CALCULATOR_PRESETS, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(STORES.WATERMARK_PRESETS)) {
          db.createObjectStore(STORES.WATERMARK_PRESETS, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        dbInstance = request.result;
        fallbackMode = false;

        dbInstance.onversionchange = () => {
          dbInstance?.close();
          dbInstance = null;
        };

        resolve(dbInstance);
      };

      request.onerror = () => {
        fallbackMode = true;
        reject(request.error ?? new Error('Failed to open BizCoreSuiteDB.'));
      };

      request.onblocked = () => {
        reject(new Error('IndexedDB upgrade was blocked by another open tab.'));
      };
    } catch (err) {
      fallbackMode = true;
      reject(err instanceof Error ? err : new Error('Unexpected IndexedDB initialization error.'));
    }
  });
}

function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction was aborted.'));
  });
}

function sortByDescDate<T>(items: T[], getDate: (item: T) => string): T[] {
  return [...items].sort((a, b) => new Date(getDate(b)).getTime() - new Date(getDate(a)).getTime());
}

export function isUsingFallbackStorage(): boolean {
  return fallbackMode;
}

export interface HydratedDatabaseState {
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
}

export async function initializeDatabase(): Promise<StorageOperationResult<HydratedDatabaseState>> {
  try {
    const db = await openBizCoreDB();

    const readTx = db.transaction([...ALL_STORE_NAMES], 'readonly');

    const [
      existingSettings,
      existingLogs,
      existingMeta,
      existingProducts,
      existingSuppliers,
      existingPOs,
      existingSales,
      existingMovements,
      existingRateCards,
      existingProposals,
      existingCalcPresets,
      existingWatermarkPresets,
    ] = await Promise.all([
      runRequest<BusinessSettings | undefined>(
        readTx.objectStore(STORES.SETTINGS).get('global_settings')
      ),
      runRequest<ActivityLogEntry[]>(readTx.objectStore(STORES.ACTIVITY_LOG).getAll()),
      runRequest<FutureModuleMeta[]>(readTx.objectStore(STORES.FUTURE_MODULES_META).getAll()),
      runRequest<Product[]>(readTx.objectStore(STORES.PRODUCTS).getAll()),
      runRequest<Supplier[]>(readTx.objectStore(STORES.SUPPLIERS).getAll()),
      runRequest<PurchaseOrder[]>(readTx.objectStore(STORES.PURCHASE_ORDERS).getAll()),
      runRequest<SaleRecord[]>(readTx.objectStore(STORES.SALES).getAll()),
      runRequest<StockMovement[]>(readTx.objectStore(STORES.STOCK_MOVEMENTS).getAll()),
      runRequest<RateCardService[]>(readTx.objectStore(STORES.RATE_CARD_SERVICES).getAll()),
      runRequest<Proposal[]>(readTx.objectStore(STORES.PROPOSALS).getAll()),
      runRequest<CalculatorPreset[]>(readTx.objectStore(STORES.CALCULATOR_PRESETS).getAll()),
      runRequest<WatermarkPreset[]>(readTx.objectStore(STORES.WATERMARK_PRESETS).getAll()),
    ]);

    let settings: BusinessSettings;
    let activityLog = existingLogs ?? [];
    let moduleMeta = existingMeta ?? [];

    const needsSettingsUpgrade =
      !existingSettings || typeof existingSettings.allowNegativeStock !== 'boolean';

    if (needsSettingsUpgrade || moduleMeta.length < MODULE_REGISTRY.length) {
      const writeTx = db.transaction(
        [STORES.SETTINGS, STORES.ACTIVITY_LOG, STORES.FUTURE_MODULES_META],
        'readwrite'
      );

      if (!existingSettings) {
        settings = createDefaultSettings();
        writeTx.objectStore(STORES.SETTINGS).put(settings);

        const initLog: ActivityLogEntry = {
          id: generateId('evt'),
          timestamp: new Date().toISOString(),
          actionType: 'SYSTEM_INIT',
          area: 'Storage Engine',
          details: `Initialized BizCoreSuiteDB (IndexedDB v${DB_VERSION}) with default workspace settings.`,
        };
        writeTx.objectStore(STORES.ACTIVITY_LOG).put(initLog);
        activityLog = [initLog, ...activityLog];
      } else {
        settings = {
          ...createDefaultSettings(),
          ...existingSettings,
          allowNegativeStock: Boolean(existingSettings.allowNegativeStock),
        };
        writeTx.objectStore(STORES.SETTINGS).put(settings);
      }

      const defaultMeta = createDefaultModuleMetaList(settings.enabledModules);
      const existingMap = new Map(moduleMeta.map((m) => [m.moduleId, m]));
      const mergedMeta: FutureModuleMeta[] = defaultMeta.map((def) => {
        const current = existingMap.get(def.moduleId);
        return current
          ? {
              ...def,
              ...current,
              reservedStoreNames: def.reservedStoreNames,
              enabled: Boolean(settings.enabledModules[def.moduleId]),
            }
          : def;
      });

      const metaStore = writeTx.objectStore(STORES.FUTURE_MODULES_META);
      mergedMeta.forEach((item) => metaStore.put(item));
      moduleMeta = mergedMeta;

      await waitForTransaction(writeTx);
    } else {
      settings = existingSettings;
    }

    return {
      ok: true,
      usedFallback: false,
      data: {
        settings,
        activityLog: sortByDescDate(activityLog, (x) => x.timestamp),
        moduleMeta,
        products: sortByDescDate(existingProducts ?? [], (x) => x.updatedAt),
        suppliers: [...(existingSuppliers ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
        purchaseOrders: sortByDescDate(existingPOs ?? [], (x) => x.createdAt),
        sales: sortByDescDate(existingSales ?? [], (x) => x.createdAt),
        stockMovements: sortByDescDate(existingMovements ?? [], (x) => x.createdAt),
        rateCardServices: [...(existingRateCards ?? [])].sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
        proposals: sortByDescDate(existingProposals ?? [], (x) => x.createdAt),
        calculatorPresets: sortByDescDate(existingCalcPresets ?? [], (x) => x.createdAt),
        watermarkPresets: [...(existingWatermarkPresets ?? [])].sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
      },
    };
  } catch (err) {
    fallbackMode = true;
    const message = err instanceof Error ? err.message : 'Unable to access IndexedDB.';
    if (memoryFallback.activityLog.length === 0) {
      memoryFallback.activityLog.push({
        id: generateId('evt'),
        timestamp: new Date().toISOString(),
        actionType: 'SYSTEM_INIT',
        area: 'Storage Engine',
        details: 'IndexedDB unavailable; running with temporary in-memory session storage.',
      });
    }
    return {
      ok: false,
      error: message,
      usedFallback: true,
      data: {
        settings: memoryFallback.settings,
        activityLog: memoryFallback.activityLog,
        moduleMeta: memoryFallback.moduleMeta,
        products: memoryFallback.products,
        suppliers: memoryFallback.suppliers,
        purchaseOrders: memoryFallback.purchaseOrders,
        sales: memoryFallback.sales,
        stockMovements: memoryFallback.stockMovements,
        rateCardServices: memoryFallback.rateCardServices,
        proposals: memoryFallback.proposals,
        calculatorPresets: memoryFallback.calculatorPresets,
        watermarkPresets: memoryFallback.watermarkPresets,
      },
    };
  }
}

export async function saveSettingsToDB(
  nextSettings: BusinessSettings,
  logEntry?: { actionType: ActivityActionType; area: string; details: string }
): Promise<
  StorageOperationResult<{
    settings: BusinessSettings;
    moduleMeta: FutureModuleMeta[];
    newLog?: ActivityLogEntry;
  }>
> {
  const stampedSettings: BusinessSettings = {
    ...nextSettings,
    id: 'global_settings',
    updatedAt: new Date().toISOString(),
  };

  try {
    if (fallbackMode) {
      memoryFallback.settings = stampedSettings;
      memoryFallback.moduleMeta = memoryFallback.moduleMeta.map((meta) => ({
        ...meta,
        enabled: stampedSettings.enabledModules[meta.moduleId],
        lastActivatedAt:
          stampedSettings.enabledModules[meta.moduleId] && !meta.lastActivatedAt
            ? stampedSettings.updatedAt
            : meta.lastActivatedAt,
        updatedAt: stampedSettings.updatedAt,
      }));
      let newLog: ActivityLogEntry | undefined;
      if (logEntry) {
        newLog = { id: generateId('evt'), timestamp: new Date().toISOString(), ...logEntry };
        memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      }
      return {
        ok: true,
        usedFallback: true,
        data: { settings: stampedSettings, moduleMeta: memoryFallback.moduleMeta, newLog },
      };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction(
      [STORES.SETTINGS, STORES.FUTURE_MODULES_META, STORES.ACTIVITY_LOG],
      'readwrite'
    );

    tx.objectStore(STORES.SETTINGS).put(stampedSettings);

    const existingMeta = await runRequest<FutureModuleMeta[]>(
      tx.objectStore(STORES.FUTURE_MODULES_META).getAll()
    );
    const baseMeta =
      existingMeta.length > 0
        ? existingMeta
        : createDefaultModuleMetaList(stampedSettings.enabledModules);

    const updatedMeta: FutureModuleMeta[] = baseMeta.map((meta) => {
      const isEnabled = Boolean(stampedSettings.enabledModules[meta.moduleId]);
      return {
        ...meta,
        enabled: isEnabled,
        lastActivatedAt:
          isEnabled && !meta.lastActivatedAt ? stampedSettings.updatedAt : meta.lastActivatedAt,
        updatedAt: stampedSettings.updatedAt,
      };
    });

    const metaStore = tx.objectStore(STORES.FUTURE_MODULES_META);
    updatedMeta.forEach((m) => metaStore.put(m));

    let newLog: ActivityLogEntry | undefined;
    if (logEntry) {
      newLog = { id: generateId('evt'), timestamp: new Date().toISOString(), ...logEntry };
      tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    }

    await waitForTransaction(tx);

    return {
      ok: true,
      usedFallback: false,
      data: { settings: stampedSettings, moduleMeta: updatedMeta, newLog },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to persist settings to IndexedDB.',
    };
  }
}

export async function saveModuleMetaToDB(
  moduleId: ModuleId,
  patch: Partial<Pick<FutureModuleMeta, 'recordPrefix' | 'notes'>>
): Promise<StorageOperationResult<{ moduleMeta: FutureModuleMeta; newLog: ActivityLogEntry }>> {
  try {
    const now = new Date().toISOString();
    const modDef = MODULE_REGISTRY.find((m) => m.id === moduleId);
    const label = modDef ? modDef.name : moduleId;

    if (fallbackMode) {
      const idx = memoryFallback.moduleMeta.findIndex((m) => m.moduleId === moduleId);
      const current =
        idx >= 0 ? memoryFallback.moduleMeta[idx] : createDefaultModuleMetaList()[0];
      const updated: FutureModuleMeta = { ...current, ...patch, updatedAt: now };
      if (idx >= 0) memoryFallback.moduleMeta[idx] = updated;
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'MODULE_CONFIG_UPDATED',
        area: label,
        details: `Updated module slot configuration (prefix: ${updated.recordPrefix}).`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { moduleMeta: updated, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.FUTURE_MODULES_META, STORES.ACTIVITY_LOG], 'readwrite');
    const metaStore = tx.objectStore(STORES.FUTURE_MODULES_META);
    const existing = await runRequest<FutureModuleMeta | undefined>(metaStore.get(moduleId));

    const fallbackDef =
      createDefaultModuleMetaList().find((m) => m.moduleId === moduleId) ??
      createDefaultModuleMetaList()[0];

    const updated: FutureModuleMeta = {
      ...(existing ?? fallbackDef),
      ...patch,
      updatedAt: now,
    };

    metaStore.put(updated);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'MODULE_CONFIG_UPDATED',
      area: label,
      details: `Updated module slot configuration (prefix: ${updated.recordPrefix}).`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { moduleMeta: updated, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update module metadata.',
    };
  }
}

/* ---------------- Phase 2 Atomic Inventory, Supplier, PO & POS Operations ---------------- */

export async function saveProductWithMovement(
  input: Omit<Product, 'id' | 'updatedAt'> & { id?: string },
  reasonNote?: string
): Promise<
  StorageOperationResult<{
    product: Product;
    movement?: StockMovement;
    newLog: ActivityLogEntry;
  }>
> {
  const now = new Date().toISOString();
  const isNew = !input.id;

  try {
    if (fallbackMode) {
      const existing = input.id
        ? memoryFallback.products.find((p) => p.id === input.id)
        : undefined;
      const product: Product = {
        ...input,
        id: input.id ?? generateId('prod'),
        updatedAt: now,
      };
      if (existing) {
        memoryFallback.products = memoryFallback.products.map((p) =>
          p.id === product.id ? product : p
        );
      } else {
        memoryFallback.products = [product, ...memoryFallback.products];
      }

      let movement: StockMovement | undefined;
      const prevQty = existing ? existing.stockQty : 0;
      const delta = product.stockQty - prevQty;
      if ((isNew && product.stockQty !== 0) || (!isNew && delta !== 0)) {
        movement = {
          id: generateId('mov'),
          productId: product.id,
          productName: product.name,
          type: isNew ? 'INITIAL_STOCK' : 'ADJUSTMENT',
          qtyChange: delta,
          beforeQty: prevQty,
          afterQty: product.stockQty,
          reference: reasonNote?.trim() || (isNew ? 'Initial product stock' : 'Product edit'),
          createdAt: now,
        };
        memoryFallback.stockMovements = [movement, ...memoryFallback.stockMovements];
      }

      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: isNew ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED',
        area: 'Inventory',
        details: `${isNew ? 'Added' : 'Updated'} SKU ${product.sku} (${product.name}) — Stock: ${product.stockQty} ${product.unit}.`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { product, movement, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction(
      [STORES.PRODUCTS, STORES.STOCK_MOVEMENTS, STORES.ACTIVITY_LOG],
      'readwrite'
    );
    const prodStore = tx.objectStore(STORES.PRODUCTS);

    const existing = input.id
      ? await runRequest<Product | undefined>(prodStore.get(input.id))
      : undefined;

    const product: Product = {
      ...input,
      id: input.id ?? generateId('prod'),
      updatedAt: now,
    };

    prodStore.put(product);

    let movement: StockMovement | undefined;
    const prevQty = existing ? existing.stockQty : 0;
    const delta = product.stockQty - prevQty;
    if ((isNew && product.stockQty !== 0) || (!isNew && delta !== 0)) {
      movement = {
        id: generateId('mov'),
        productId: product.id,
        productName: product.name,
        type: isNew ? 'INITIAL_STOCK' : 'ADJUSTMENT',
        qtyChange: delta,
        beforeQty: prevQty,
        afterQty: product.stockQty,
        reference: reasonNote?.trim() || (isNew ? 'Initial product stock' : 'Product edit'),
        createdAt: now,
      };
      tx.objectStore(STORES.STOCK_MOVEMENTS).put(movement);
    }

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: isNew ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED',
      area: 'Inventory',
      details: `${isNew ? 'Added' : 'Updated'} SKU ${product.sku} (${product.name}) — Stock: ${product.stockQty} ${product.unit}.`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { product, movement, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save product.',
    };
  }
}

export async function adjustProductStockInDB(
  productId: string,
  qtyChange: number,
  reason: string
): Promise<
  StorageOperationResult<{
    product: Product;
    movement: StockMovement;
    newLog: ActivityLogEntry;
  }>
> {
  if (qtyChange === 0) {
    return { ok: false, error: 'Stock adjustment quantity cannot be zero.' };
  }
  const now = new Date().toISOString();
  const cleanReason = reason.trim() || 'Manual stock adjustment';

  try {
    if (fallbackMode) {
      const target = memoryFallback.products.find((p) => p.id === productId);
      if (!target) return { ok: false, error: 'Product record not found.' };

      const beforeQty = target.stockQty;
      const afterQty = beforeQty + qtyChange;
      if (afterQty < 0) {
        return { ok: false, error: `Cannot reduce ${target.name} below 0.` };
      }

      const updated: Product = { ...target, stockQty: afterQty, updatedAt: now };
      memoryFallback.products = memoryFallback.products.map((p) =>
        p.id === productId ? updated : p
      );

      const movement: StockMovement = {
        id: generateId('mov'),
        productId: updated.id,
        productName: updated.name,
        type: 'ADJUSTMENT',
        qtyChange,
        beforeQty,
        afterQty,
        reference: cleanReason,
        createdAt: now,
      };
      memoryFallback.stockMovements = [movement, ...memoryFallback.stockMovements];

      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'STOCK_ADJUSTED',
        area: 'Inventory',
        details: `Adjusted ${updated.sku} (${updated.name}) by ${qtyChange > 0 ? `+${qtyChange}` : qtyChange} (${beforeQty} -> ${afterQty}): ${cleanReason}.`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { product: updated, movement, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction(
      [STORES.PRODUCTS, STORES.STOCK_MOVEMENTS, STORES.ACTIVITY_LOG],
      'readwrite'
    );
    const prodStore = tx.objectStore(STORES.PRODUCTS);
    const target = await runRequest<Product | undefined>(prodStore.get(productId));

    if (!target) {
      tx.abort();
      return { ok: false, error: 'Product record not found.' };
    }

    const beforeQty = target.stockQty;
    const afterQty = beforeQty + qtyChange;
    if (afterQty < 0) {
      tx.abort();
      return { ok: false, error: `Cannot reduce "${target.name}" stock below 0.` };
    }

    const updated: Product = { ...target, stockQty: afterQty, updatedAt: now };
    prodStore.put(updated);

    const movement: StockMovement = {
      id: generateId('mov'),
      productId: updated.id,
      productName: updated.name,
      type: 'ADJUSTMENT',
      qtyChange,
      beforeQty,
      afterQty,
      reference: cleanReason,
      createdAt: now,
    };
    tx.objectStore(STORES.STOCK_MOVEMENTS).put(movement);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'STOCK_ADJUSTED',
      area: 'Inventory',
      details: `Adjusted ${updated.sku} (${updated.name}) by ${qtyChange > 0 ? `+${qtyChange}` : qtyChange} (${beforeQty} -> ${afterQty}): ${cleanReason}.`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { product: updated, movement, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to adjust product stock.',
    };
  }
}

export async function deleteProductFromDB(
  productId: string
): Promise<StorageOperationResult<{ newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const target = memoryFallback.products.find((p) => p.id === productId);
      memoryFallback.products = memoryFallback.products.filter((p) => p.id !== productId);
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'PRODUCT_DELETED',
        area: 'Inventory',
        details: `Deleted product ${target ? `${target.sku} (${target.name})` : productId}.`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.PRODUCTS, STORES.ACTIVITY_LOG], 'readwrite');
    const prodStore = tx.objectStore(STORES.PRODUCTS);
    const target = await runRequest<Product | undefined>(prodStore.get(productId));
    prodStore.delete(productId);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'PRODUCT_DELETED',
      area: 'Inventory',
      details: `Deleted product ${target ? `${target.sku} (${target.name})` : productId}.`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete product.',
    };
  }
}

export async function saveSupplierToDB(
  input: Omit<Supplier, 'id'> & { id?: string }
): Promise<StorageOperationResult<{ supplier: Supplier; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  const isNew = !input.id;
  const supplier: Supplier = {
    ...input,
    id: input.id ?? generateId('sup'),
  };

  try {
    if (fallbackMode) {
      if (isNew) {
        memoryFallback.suppliers = [...memoryFallback.suppliers, supplier].sort((a, b) =>
          a.name.localeCompare(b.name)
        );
      } else {
        memoryFallback.suppliers = memoryFallback.suppliers
          .map((s) => (s.id === supplier.id ? supplier : s))
          .sort((a, b) => a.name.localeCompare(b.name));
      }
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'SUPPLIER_SAVED',
        area: 'Suppliers',
        details: `${isNew ? 'Added' : 'Updated'} supplier "${supplier.name}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { supplier, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.SUPPLIERS, STORES.ACTIVITY_LOG], 'readwrite');
    tx.objectStore(STORES.SUPPLIERS).put(supplier);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'SUPPLIER_SAVED',
      area: 'Suppliers',
      details: `${isNew ? 'Added' : 'Updated'} supplier "${supplier.name}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { supplier, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save supplier.',
    };
  }
}

export async function deleteSupplierFromDB(
  supplierId: string
): Promise<StorageOperationResult<{ newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const target = memoryFallback.suppliers.find((s) => s.id === supplierId);
      memoryFallback.suppliers = memoryFallback.suppliers.filter((s) => s.id !== supplierId);
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'SUPPLIER_DELETED',
        area: 'Suppliers',
        details: `Removed supplier "${target?.name ?? supplierId}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.SUPPLIERS, STORES.ACTIVITY_LOG], 'readwrite');
    const supStore = tx.objectStore(STORES.SUPPLIERS);
    const target = await runRequest<Supplier | undefined>(supStore.get(supplierId));
    supStore.delete(supplierId);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'SUPPLIER_DELETED',
      area: 'Suppliers',
      details: `Removed supplier "${target?.name ?? supplierId}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete supplier.',
    };
  }
}

export async function savePurchaseOrderToDB(
  po: Omit<PurchaseOrder, 'id' | 'createdAt' | 'receivedAt'> & {
    id?: string;
    createdAt?: string;
    receivedAt?: string | null;
  }
): Promise<StorageOperationResult<{ purchaseOrder: PurchaseOrder; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  const isNew = !po.id;
  const purchaseOrder: PurchaseOrder = {
    ...po,
    id: po.id ?? generateId('po'),
    createdAt: po.createdAt ?? now,
    receivedAt: po.receivedAt ?? null,
  };

  try {
    if (fallbackMode) {
      if (isNew) {
        memoryFallback.purchaseOrders = [purchaseOrder, ...memoryFallback.purchaseOrders];
      } else {
        memoryFallback.purchaseOrders = memoryFallback.purchaseOrders.map((p) =>
          p.id === purchaseOrder.id ? purchaseOrder : p
        );
      }
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'PO_CREATED',
        area: 'Purchase Orders',
        details: `${isNew ? 'Created' : 'Updated'} ${purchaseOrder.poNumber} (${purchaseOrder.status}) with ${purchaseOrder.items.length} line item(s).`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { purchaseOrder, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.PURCHASE_ORDERS, STORES.ACTIVITY_LOG], 'readwrite');
    tx.objectStore(STORES.PURCHASE_ORDERS).put(purchaseOrder);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'PO_CREATED',
      area: 'Purchase Orders',
      details: `${isNew ? 'Created' : 'Updated'} ${purchaseOrder.poNumber} (${purchaseOrder.status}) with ${purchaseOrder.items.length} line item(s).`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { purchaseOrder, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save purchase order.',
    };
  }
}

/**
 * Atomically marks a Purchase Order as Received, increments stockQty for all line items,
 * writes PO_RECEIVED stock_movements entries, and logs activity.
 */
export async function receivePurchaseOrderInDB(poId: string): Promise<
  StorageOperationResult<{
    purchaseOrder: PurchaseOrder;
    updatedProducts: Product[];
    newMovements: StockMovement[];
    newLog: ActivityLogEntry;
  }>
> {
  const now = new Date().toISOString();

  try {
    if (fallbackMode) {
      const po = memoryFallback.purchaseOrders.find((p) => p.id === poId);
      if (!po) return { ok: false, error: 'Purchase order not found.' };
      if (po.status === 'Received') return { ok: false, error: 'Purchase order is already received.' };

      const receivedPo: PurchaseOrder = { ...po, status: 'Received', receivedAt: now };
      const updatedProducts: Product[] = [];
      const newMovements: StockMovement[] = [];

      for (const line of po.items) {
        const prod = memoryFallback.products.find((p) => p.id === line.productId);
        if (!prod) continue;
        const beforeQty = prod.stockQty;
        const afterQty = beforeQty + line.qty;
        const nextProd: Product = {
          ...prod,
          stockQty: afterQty,
          costPrice: line.unitCost > 0 ? line.unitCost : prod.costPrice,
          updatedAt: now,
        };
        updatedProducts.push(nextProd);
        memoryFallback.products = memoryFallback.products.map((p) =>
          p.id === nextProd.id ? nextProd : p
        );
        const mov: StockMovement = {
          id: generateId('mov'),
          productId: nextProd.id,
          productName: nextProd.name,
          type: 'PO_RECEIVED',
          qtyChange: line.qty,
          beforeQty,
          afterQty,
          reference: po.poNumber,
          createdAt: now,
        };
        newMovements.push(mov);
      }

      memoryFallback.purchaseOrders = memoryFallback.purchaseOrders.map((p) =>
        p.id === poId ? receivedPo : p
      );
      memoryFallback.stockMovements = [...newMovements, ...memoryFallback.stockMovements];

      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'PO_RECEIVED',
        area: 'Purchase Orders',
        details: `Marked ${po.poNumber} as Received and added stock for ${newMovements.length} item(s).`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return {
        ok: true,
        usedFallback: true,
        data: { purchaseOrder: receivedPo, updatedProducts, newMovements, newLog },
      };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction(
      [STORES.PURCHASE_ORDERS, STORES.PRODUCTS, STORES.STOCK_MOVEMENTS, STORES.ACTIVITY_LOG],
      'readwrite'
    );

    const poStore = tx.objectStore(STORES.PURCHASE_ORDERS);
    const prodStore = tx.objectStore(STORES.PRODUCTS);
    const movStore = tx.objectStore(STORES.STOCK_MOVEMENTS);

    const po = await runRequest<PurchaseOrder | undefined>(poStore.get(poId));
    if (!po) {
      tx.abort();
      return { ok: false, error: 'Purchase order not found.' };
    }
    if (po.status === 'Received') {
      tx.abort();
      return { ok: false, error: 'Purchase order has already been received.' };
    }

    const updatedProducts: Product[] = [];
    const newMovements: StockMovement[] = [];

    for (const line of po.items) {
      const prod = await runRequest<Product | undefined>(prodStore.get(line.productId));
      if (!prod) continue;

      const beforeQty = prod.stockQty;
      const afterQty = beforeQty + line.qty;
      const nextProd: Product = {
        ...prod,
        stockQty: afterQty,
        costPrice: line.unitCost > 0 ? line.unitCost : prod.costPrice,
        updatedAt: now,
      };
      prodStore.put(nextProd);
      updatedProducts.push(nextProd);

      const mov: StockMovement = {
        id: generateId('mov'),
        productId: nextProd.id,
        productName: nextProd.name,
        type: 'PO_RECEIVED',
        qtyChange: line.qty,
        beforeQty,
        afterQty,
        reference: po.poNumber,
        createdAt: now,
      };
      movStore.put(mov);
      newMovements.push(mov);
    }

    const receivedPo: PurchaseOrder = { ...po, status: 'Received', receivedAt: now };
    poStore.put(receivedPo);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'PO_RECEIVED',
      area: 'Purchase Orders',
      details: `Marked ${po.poNumber} as Received and added stock for ${newMovements.length} item(s).`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return {
      ok: true,
      usedFallback: false,
      data: { purchaseOrder: receivedPo, updatedProducts, newMovements, newLog },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to receive purchase order.',
    };
  }
}

export interface CompleteSaleInput {
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  items: SaleItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
}

/**
 * Atomically completes a POS sale: validates stock (unless allowNegativeStock is true),
 * deducts products.stockQty, records POS_SALE stock_movements, saves sale, and logs activity.
 */
export async function completePosSaleInDB(
  input: CompleteSaleInput,
  allowNegativeStock: boolean
): Promise<
  StorageOperationResult<{
    sale: SaleRecord;
    updatedProducts: Product[];
    newMovements: StockMovement[];
    newLog: ActivityLogEntry;
  }>
> {
  if (input.items.length === 0) {
    return { ok: false, error: 'Cannot complete a sale with an empty cart.' };
  }

  const now = new Date().toISOString();
  const sale: SaleRecord = {
    id: generateId('sale'),
    invoiceNumber: input.invoiceNumber,
    customerName: input.customerName.trim() || 'Walk-in Customer',
    customerPhone: input.customerPhone.trim(),
    items: input.items,
    subtotal: input.subtotal,
    discountAmount: input.discountAmount,
    taxAmount: input.taxAmount,
    totalAmount: input.totalAmount,
    paymentMethod: input.paymentMethod,
    createdAt: now,
  };

  try {
    if (fallbackMode) {
      const updatedProducts: Product[] = [];
      const newMovements: StockMovement[] = [];

      for (const line of input.items) {
        const prod = memoryFallback.products.find((p) => p.id === line.productId);
        if (!prod) {
          return { ok: false, error: `Product "${line.productName}" no longer exists.` };
        }
        if (!allowNegativeStock && prod.stockQty < line.qty) {
          return {
            ok: false,
            error: `Insufficient stock for "${prod.name}" (available: ${prod.stockQty}, requested: ${line.qty}).`,
          };
        }
      }

      for (const line of input.items) {
        const prod = memoryFallback.products.find((p) => p.id === line.productId)!;
        const beforeQty = prod.stockQty;
        const afterQty = beforeQty - line.qty;
        const nextProd: Product = { ...prod, stockQty: afterQty, updatedAt: now };
        updatedProducts.push(nextProd);
        memoryFallback.products = memoryFallback.products.map((p) =>
          p.id === nextProd.id ? nextProd : p
        );
        newMovements.push({
          id: generateId('mov'),
          productId: nextProd.id,
          productName: nextProd.name,
          type: 'POS_SALE',
          qtyChange: -line.qty,
          beforeQty,
          afterQty,
          reference: sale.invoiceNumber,
          createdAt: now,
        });
      }

      memoryFallback.sales = [sale, ...memoryFallback.sales];
      memoryFallback.stockMovements = [...newMovements, ...memoryFallback.stockMovements];

      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'POS_SALE_COMPLETED',
        area: 'POS & Billing',
        details: `Completed ${sale.invoiceNumber} (${sale.paymentMethod}) — ${input.items.length} line(s), total ${sale.totalAmount.toFixed(2)}.`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return {
        ok: true,
        usedFallback: true,
        data: { sale, updatedProducts, newMovements, newLog },
      };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction(
      [STORES.PRODUCTS, STORES.SALES, STORES.STOCK_MOVEMENTS, STORES.ACTIVITY_LOG],
      'readwrite'
    );

    const prodStore = tx.objectStore(STORES.PRODUCTS);
    const salesStore = tx.objectStore(STORES.SALES);
    const movStore = tx.objectStore(STORES.STOCK_MOVEMENTS);

    const loadedProducts = new Map<string, Product>();
    for (const line of input.items) {
      const prod = await runRequest<Product | undefined>(prodStore.get(line.productId));
      if (!prod) {
        tx.abort();
        return { ok: false, error: `Product "${line.productName}" could not be found.` };
      }
      if (!allowNegativeStock && prod.stockQty < line.qty) {
        tx.abort();
        return {
          ok: false,
          error: `Insufficient stock for "${prod.name}" (available: ${prod.stockQty}, requested: ${line.qty}).`,
        };
      }
      loadedProducts.set(line.productId, prod);
    }

    const updatedProducts: Product[] = [];
    const newMovements: StockMovement[] = [];

    for (const line of input.items) {
      const prod = loadedProducts.get(line.productId)!;
      const beforeQty = prod.stockQty;
      const afterQty = beforeQty - line.qty;
      const nextProd: Product = { ...prod, stockQty: afterQty, updatedAt: now };
      prodStore.put(nextProd);
      updatedProducts.push(nextProd);

      const mov: StockMovement = {
        id: generateId('mov'),
        productId: nextProd.id,
        productName: nextProd.name,
        type: 'POS_SALE',
        qtyChange: -line.qty,
        beforeQty,
        afterQty,
        reference: sale.invoiceNumber,
        createdAt: now,
      };
      movStore.put(mov);
      newMovements.push(mov);
    }

    salesStore.put(sale);

    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'POS_SALE_COMPLETED',
      area: 'POS & Billing',
      details: `Completed ${sale.invoiceNumber} (${sale.paymentMethod}) — ${input.items.length} line(s), total ${sale.totalAmount.toFixed(2)}.`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);

    await waitForTransaction(tx);
    return {
      ok: true,
      usedFallback: false,
      data: { sale, updatedProducts, newMovements, newLog },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to complete POS sale.',
    };
  }
}

/* ---------------- Phase 3 Rate Cards, Proposals, Calculator & Watermark Presets ---------------- */

export async function saveRateCardServiceToDB(
  input: Omit<RateCardService, 'id'> & { id?: string }
): Promise<StorageOperationResult<{ service: RateCardService; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  const isNew = !input.id;
  const service: RateCardService = {
    ...input,
    id: input.id ?? generateId('rc'),
  };

  try {
    if (fallbackMode) {
      memoryFallback.rateCardServices = isNew
        ? [...memoryFallback.rateCardServices, service]
        : memoryFallback.rateCardServices.map((s) => (s.id === service.id ? service : s));
      memoryFallback.rateCardServices.sort((a, b) => a.name.localeCompare(b.name));
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'RATE_CARD_SAVED',
        area: 'Rate Card Catalog',
        details: `${isNew ? 'Added' : 'Updated'} service "${service.name}" (${service.billingType}).`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { service, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.RATE_CARD_SERVICES, STORES.ACTIVITY_LOG], 'readwrite');
    tx.objectStore(STORES.RATE_CARD_SERVICES).put(service);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'RATE_CARD_SAVED',
      area: 'Rate Card Catalog',
      details: `${isNew ? 'Added' : 'Updated'} service "${service.name}" (${service.billingType}).`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { service, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save rate card service.',
    };
  }
}

export async function deleteRateCardServiceFromDB(
  serviceId: string
): Promise<StorageOperationResult<{ newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const target = memoryFallback.rateCardServices.find((s) => s.id === serviceId);
      memoryFallback.rateCardServices = memoryFallback.rateCardServices.filter(
        (s) => s.id !== serviceId
      );
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'RATE_CARD_DELETED',
        area: 'Rate Card Catalog',
        details: `Removed rate card service "${target?.name ?? serviceId}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.RATE_CARD_SERVICES, STORES.ACTIVITY_LOG], 'readwrite');
    const store = tx.objectStore(STORES.RATE_CARD_SERVICES);
    const target = await runRequest<RateCardService | undefined>(store.get(serviceId));
    store.delete(serviceId);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'RATE_CARD_DELETED',
      area: 'Rate Card Catalog',
      details: `Removed rate card service "${target?.name ?? serviceId}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete rate card service.',
    };
  }
}

export async function saveProposalToDB(
  input: Omit<Proposal, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
): Promise<StorageOperationResult<{ proposal: Proposal; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  const isNew = !input.id;
  const proposal: Proposal = {
    ...input,
    id: input.id ?? generateId('prop'),
    createdAt: input.createdAt ?? now,
  };

  try {
    if (fallbackMode) {
      memoryFallback.proposals = isNew
        ? [proposal, ...memoryFallback.proposals]
        : memoryFallback.proposals.map((p) => (p.id === proposal.id ? proposal : p));
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'PROPOSAL_SAVED',
        area: 'Proposals',
        details: `${isNew ? 'Created' : 'Updated'} ${proposal.proposalNumber} for ${proposal.clientCompany || proposal.clientName} (${proposal.status}).`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { proposal, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.PROPOSALS, STORES.ACTIVITY_LOG], 'readwrite');
    tx.objectStore(STORES.PROPOSALS).put(proposal);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'PROPOSAL_SAVED',
      area: 'Proposals',
      details: `${isNew ? 'Created' : 'Updated'} ${proposal.proposalNumber} for ${proposal.clientCompany || proposal.clientName} (${proposal.status}).`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { proposal, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save proposal.',
    };
  }
}

export async function updateProposalStatusInDB(
  proposalId: string,
  status: ProposalStatus
): Promise<StorageOperationResult<{ proposal: Proposal; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const current = memoryFallback.proposals.find((p) => p.id === proposalId);
      if (!current) return { ok: false, error: 'Proposal not found.' };
      const updated: Proposal = { ...current, status };
      memoryFallback.proposals = memoryFallback.proposals.map((p) =>
        p.id === proposalId ? updated : p
      );
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'PROPOSAL_STATUS_UPDATED',
        area: 'Proposals',
        details: `Marked ${updated.proposalNumber} as ${status}.`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { proposal: updated, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.PROPOSALS, STORES.ACTIVITY_LOG], 'readwrite');
    const store = tx.objectStore(STORES.PROPOSALS);
    const current = await runRequest<Proposal | undefined>(store.get(proposalId));
    if (!current) {
      tx.abort();
      return { ok: false, error: 'Proposal not found.' };
    }
    const updated: Proposal = { ...current, status };
    store.put(updated);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'PROPOSAL_STATUS_UPDATED',
      area: 'Proposals',
      details: `Marked ${updated.proposalNumber} as ${status}.`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { proposal: updated, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update proposal status.',
    };
  }
}

export async function deleteProposalFromDB(
  proposalId: string
): Promise<StorageOperationResult<{ newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const target = memoryFallback.proposals.find((p) => p.id === proposalId);
      memoryFallback.proposals = memoryFallback.proposals.filter((p) => p.id !== proposalId);
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'PROPOSAL_DELETED',
        area: 'Proposals',
        details: `Deleted proposal ${target?.proposalNumber ?? proposalId}.`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.PROPOSALS, STORES.ACTIVITY_LOG], 'readwrite');
    const store = tx.objectStore(STORES.PROPOSALS);
    const target = await runRequest<Proposal | undefined>(store.get(proposalId));
    store.delete(proposalId);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'PROPOSAL_DELETED',
      area: 'Proposals',
      details: `Deleted proposal ${target?.proposalNumber ?? proposalId}.`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete proposal.',
    };
  }
}

export async function saveCalculatorPresetToDB(
  input: Omit<CalculatorPreset, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
): Promise<StorageOperationResult<{ preset: CalculatorPreset; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  const preset: CalculatorPreset = {
    ...input,
    id: input.id ?? generateId('calc'),
    createdAt: input.createdAt ?? now,
  };

  try {
    if (fallbackMode) {
      const exists = memoryFallback.calculatorPresets.some((p) => p.id === preset.id);
      memoryFallback.calculatorPresets = exists
        ? memoryFallback.calculatorPresets.map((p) => (p.id === preset.id ? preset : p))
        : [preset, ...memoryFallback.calculatorPresets];
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'CALC_PRESET_SAVED',
        area: 'ROI / Loan Calculator',
        details: `Saved ${preset.mode.toUpperCase()} scenario "${preset.presetName}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { preset, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.CALCULATOR_PRESETS, STORES.ACTIVITY_LOG], 'readwrite');
    tx.objectStore(STORES.CALCULATOR_PRESETS).put(preset);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'CALC_PRESET_SAVED',
      area: 'ROI / Loan Calculator',
      details: `Saved ${preset.mode.toUpperCase()} scenario "${preset.presetName}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { preset, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save calculator scenario.',
    };
  }
}

export async function deleteCalculatorPresetFromDB(
  presetId: string
): Promise<StorageOperationResult<{ newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const target = memoryFallback.calculatorPresets.find((p) => p.id === presetId);
      memoryFallback.calculatorPresets = memoryFallback.calculatorPresets.filter(
        (p) => p.id !== presetId
      );
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'CALC_PRESET_DELETED',
        area: 'ROI / Loan Calculator',
        details: `Removed scenario "${target?.presetName ?? presetId}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.CALCULATOR_PRESETS, STORES.ACTIVITY_LOG], 'readwrite');
    const store = tx.objectStore(STORES.CALCULATOR_PRESETS);
    const target = await runRequest<CalculatorPreset | undefined>(store.get(presetId));
    store.delete(presetId);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'CALC_PRESET_DELETED',
      area: 'ROI / Loan Calculator',
      details: `Removed scenario "${target?.presetName ?? presetId}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete calculator scenario.',
    };
  }
}

export async function saveWatermarkPresetToDB(
  input: Omit<WatermarkPreset, 'id'> & { id?: string }
): Promise<StorageOperationResult<{ preset: WatermarkPreset; newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  const preset: WatermarkPreset = {
    ...input,
    id: input.id ?? generateId('wm'),
  };

  try {
    if (fallbackMode) {
      const exists = memoryFallback.watermarkPresets.some((p) => p.id === preset.id);
      memoryFallback.watermarkPresets = exists
        ? memoryFallback.watermarkPresets.map((p) => (p.id === preset.id ? preset : p))
        : [...memoryFallback.watermarkPresets, preset];
      memoryFallback.watermarkPresets.sort((a, b) => a.name.localeCompare(b.name));
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'WATERMARK_PRESET_SAVED',
        area: 'Watermark Studio',
        details: `Saved watermark preset "${preset.name}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { preset, newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.WATERMARK_PRESETS, STORES.ACTIVITY_LOG], 'readwrite');
    tx.objectStore(STORES.WATERMARK_PRESETS).put(preset);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'WATERMARK_PRESET_SAVED',
      area: 'Watermark Studio',
      details: `Saved watermark preset "${preset.name}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { preset, newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save watermark preset.',
    };
  }
}

export async function deleteWatermarkPresetFromDB(
  presetId: string
): Promise<StorageOperationResult<{ newLog: ActivityLogEntry }>> {
  const now = new Date().toISOString();
  try {
    if (fallbackMode) {
      const target = memoryFallback.watermarkPresets.find((p) => p.id === presetId);
      memoryFallback.watermarkPresets = memoryFallback.watermarkPresets.filter(
        (p) => p.id !== presetId
      );
      const newLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: now,
        actionType: 'WATERMARK_PRESET_DELETED',
        area: 'Watermark Studio',
        details: `Deleted watermark preset "${target?.name ?? presetId}".`,
      };
      memoryFallback.activityLog = [newLog, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: { newLog } };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([STORES.WATERMARK_PRESETS, STORES.ACTIVITY_LOG], 'readwrite');
    const store = tx.objectStore(STORES.WATERMARK_PRESETS);
    const target = await runRequest<WatermarkPreset | undefined>(store.get(presetId));
    store.delete(presetId);
    const newLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: now,
      actionType: 'WATERMARK_PRESET_DELETED',
      area: 'Watermark Studio',
      details: `Deleted watermark preset "${target?.name ?? presetId}".`,
    };
    tx.objectStore(STORES.ACTIVITY_LOG).put(newLog);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: { newLog } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete watermark preset.',
    };
  }
}

export async function logBatchWatermarkExport(
  imageCount: number,
  format: string
): Promise<StorageOperationResult<ActivityLogEntry>> {
  const entry: ActivityLogEntry = {
    id: generateId('evt'),
    timestamp: new Date().toISOString(),
    actionType: 'WATERMARK_BATCH_EXPORTED',
    area: 'Watermark Studio',
    details: `Processed ${imageCount} image(s) as ${format.replace('image/', '').toUpperCase()} and exported ZIP archive.`,
  };

  try {
    if (fallbackMode) {
      memoryFallback.activityLog = [entry, ...memoryFallback.activityLog];
      return { ok: true, usedFallback: true, data: entry };
    }
    const db = await openBizCoreDB();
    const tx = db.transaction(STORES.ACTIVITY_LOG, 'readwrite');
    tx.objectStore(STORES.ACTIVITY_LOG).put(entry);
    await waitForTransaction(tx);
    return { ok: true, usedFallback: false, data: entry };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to log watermark export.',
    };
  }
}

/* ---------------- Master Backup, Restore, Sample Data, Reset & Stats ---------------- */

export async function exportMasterBackupFromDB(): Promise<StorageOperationResult<BackupPayload>> {
  try {
    const exportedAt = new Date().toISOString();

    if (fallbackMode) {
      const exportLog: ActivityLogEntry = {
        id: generateId('evt'),
        timestamp: exportedAt,
        actionType: 'BACKUP_EXPORTED',
        area: 'Backup & Data',
        details: 'Exported master JSON backup snapshot (all 12 IndexedDB stores).',
      };
      memoryFallback.activityLog = [exportLog, ...memoryFallback.activityLog];
      return {
        ok: true,
        usedFallback: true,
        data: {
          appName: 'BizCore Suite',
          appVersion: APP_VERSION,
          schemaVersion: DB_VERSION,
          exportedAt,
          data: {
            settings: memoryFallback.settings,
            activity_log: memoryFallback.activityLog,
            future_modules_meta: memoryFallback.moduleMeta,
            products: memoryFallback.products,
            suppliers: memoryFallback.suppliers,
            purchase_orders: memoryFallback.purchaseOrders,
            sales: memoryFallback.sales,
            stock_movements: memoryFallback.stockMovements,
            rate_card_services: memoryFallback.rateCardServices,
            proposals: memoryFallback.proposals,
            calculator_presets: memoryFallback.calculatorPresets,
            watermark_presets: memoryFallback.watermarkPresets,
          },
        },
      };
    }

    const db = await openBizCoreDB();

    const logTx = db.transaction(STORES.ACTIVITY_LOG, 'readwrite');
    const exportLog: ActivityLogEntry = {
      id: generateId('evt'),
      timestamp: exportedAt,
      actionType: 'BACKUP_EXPORTED',
      area: 'Backup & Data',
      details: 'Exported master JSON backup snapshot (all 12 IndexedDB stores).',
    };
    logTx.objectStore(STORES.ACTIVITY_LOG).put(exportLog);
    await waitForTransaction(logTx);

    const readTx = db.transaction([...ALL_STORE_NAMES], 'readonly');

    const [
      settings,
      activity_log,
      future_modules_meta,
      products,
      suppliers,
      purchase_orders,
      sales,
      stock_movements,
      rate_card_services,
      proposals,
      calculator_presets,
      watermark_presets,
    ] = await Promise.all([
      runRequest<BusinessSettings | undefined>(
        readTx.objectStore(STORES.SETTINGS).get('global_settings')
      ),
      runRequest<ActivityLogEntry[]>(readTx.objectStore(STORES.ACTIVITY_LOG).getAll()),
      runRequest<FutureModuleMeta[]>(readTx.objectStore(STORES.FUTURE_MODULES_META).getAll()),
      runRequest<Product[]>(readTx.objectStore(STORES.PRODUCTS).getAll()),
      runRequest<Supplier[]>(readTx.objectStore(STORES.SUPPLIERS).getAll()),
      runRequest<PurchaseOrder[]>(readTx.objectStore(STORES.PURCHASE_ORDERS).getAll()),
      runRequest<SaleRecord[]>(readTx.objectStore(STORES.SALES).getAll()),
      runRequest<StockMovement[]>(readTx.objectStore(STORES.STOCK_MOVEMENTS).getAll()),
      runRequest<RateCardService[]>(readTx.objectStore(STORES.RATE_CARD_SERVICES).getAll()),
      runRequest<Proposal[]>(readTx.objectStore(STORES.PROPOSALS).getAll()),
      runRequest<CalculatorPreset[]>(readTx.objectStore(STORES.CALCULATOR_PRESETS).getAll()),
      runRequest<WatermarkPreset[]>(readTx.objectStore(STORES.WATERMARK_PRESETS).getAll()),
    ]);

    return {
      ok: true,
      usedFallback: false,
      data: {
        appName: 'BizCore Suite',
        appVersion: APP_VERSION,
        schemaVersion: DB_VERSION,
        exportedAt,
        data: {
          settings: settings ?? createDefaultSettings(),
          activity_log: sortByDescDate(activity_log ?? [], (x) => x.timestamp),
          future_modules_meta: future_modules_meta ?? createDefaultModuleMetaList(),
          products: products ?? [],
          suppliers: suppliers ?? [],
          purchase_orders: purchase_orders ?? [],
          sales: sales ?? [],
          stock_movements: stock_movements ?? [],
          rate_card_services: rate_card_services ?? [],
          proposals: proposals ?? [],
          calculator_presets: calculator_presets ?? [],
          watermark_presets: watermark_presets ?? [],
        },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to export backup from IndexedDB.',
    };
  }
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  payload?: BackupPayload;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file must contain a valid JSON object.' };
  }

  const candidate = raw as Partial<BackupPayload>;
  if (candidate.appName !== 'BizCore Suite') {
    return { valid: false, error: 'Unrecognized backup file: missing BizCore Suite signature.' };
  }

  if (!candidate.data || typeof candidate.data !== 'object') {
    return { valid: false, error: 'Backup file is missing the required "data" section.' };
  }

  const {
    settings,
    activity_log,
    future_modules_meta,
    products,
    suppliers,
    purchase_orders,
    sales,
    stock_movements,
    rate_card_services,
    proposals,
    calculator_presets,
    watermark_presets,
  } = candidate.data;

  if (!settings || typeof settings !== 'object' || typeof settings.businessName !== 'string') {
    return { valid: false, error: 'Backup file contains invalid or incomplete business settings.' };
  }

  if (!Array.isArray(activity_log)) {
    return { valid: false, error: 'Backup file is missing a valid activity_log array.' };
  }

  if (!Array.isArray(future_modules_meta)) {
    return { valid: false, error: 'Backup file is missing a valid future_modules_meta array.' };
  }

  const defaults = createDefaultSettings();
  const sanitizedSettings: BusinessSettings = {
    ...defaults,
    ...settings,
    id: 'global_settings',
    allowNegativeStock: Boolean(settings.allowNegativeStock),
    enabledModules: {
      ...defaults.enabledModules,
      ...(settings.enabledModules ?? {}),
    },
    defaultTaxRate:
      typeof settings.defaultTaxRate === 'number' && !Number.isNaN(settings.defaultTaxRate)
        ? settings.defaultTaxRate
        : 0,
  };

  const defaultMeta = createDefaultModuleMetaList(sanitizedSettings.enabledModules);
  const incomingMetaMap = new Map(future_modules_meta.map((m) => [m.moduleId, m]));
  const sanitizedMeta: FutureModuleMeta[] = defaultMeta.map((def) => {
    const incoming = incomingMetaMap.get(def.moduleId);
    return incoming
      ? {
          ...def,
          ...incoming,
          reservedStoreNames: def.reservedStoreNames,
          enabled: Boolean(sanitizedSettings.enabledModules[def.moduleId]),
        }
      : def;
  });

  return {
    valid: true,
    payload: {
      appName: 'BizCore Suite',
      appVersion: candidate.appVersion ?? APP_VERSION,
      schemaVersion: candidate.schemaVersion ?? DB_VERSION,
      exportedAt: candidate.exportedAt ?? new Date().toISOString(),
      data: {
        settings: sanitizedSettings,
        activity_log,
        future_modules_meta: sanitizedMeta,
        products: Array.isArray(products) ? products : [],
        suppliers: Array.isArray(suppliers) ? suppliers : [],
        purchase_orders: Array.isArray(purchase_orders) ? purchase_orders : [],
        sales: Array.isArray(sales) ? sales : [],
        stock_movements: Array.isArray(stock_movements) ? stock_movements : [],
        rate_card_services: Array.isArray(rate_card_services) ? rate_card_services : [],
        proposals: Array.isArray(proposals) ? proposals : [],
        calculator_presets: Array.isArray(calculator_presets) ? calculator_presets : [],
        watermark_presets: Array.isArray(watermark_presets) ? watermark_presets : [],
      },
    },
  };
}

export async function restoreMasterBackupToDB(
  payload: BackupPayload
): Promise<StorageOperationResult<HydratedDatabaseState>> {
  const products = payload.data.products ?? [];
  const suppliers = payload.data.suppliers ?? [];
  const purchaseOrders = payload.data.purchase_orders ?? [];
  const sales = payload.data.sales ?? [];
  const stockMovements = payload.data.stock_movements ?? [];
  const rateCardServices = payload.data.rate_card_services ?? [];
  const proposals = payload.data.proposals ?? [];
  const calculatorPresets = payload.data.calculator_presets ?? [];
  const watermarkPresets = payload.data.watermark_presets ?? [];

  const restoreLog: ActivityLogEntry = {
    id: generateId('evt'),
    timestamp: new Date().toISOString(),
    actionType: 'BACKUP_RESTORED',
    area: 'Backup & Data',
    details: `Restored backup (${products.length} products, ${sales.length} sales, ${proposals.length} proposals, ${payload.data.activity_log.length} log events).`,
  };

  const nextLogs = sortByDescDate([restoreLog, ...payload.data.activity_log], (x) => x.timestamp);

  try {
    if (fallbackMode) {
      memoryFallback.settings = payload.data.settings;
      memoryFallback.activityLog = nextLogs;
      memoryFallback.moduleMeta = payload.data.future_modules_meta;
      memoryFallback.products = sortByDescDate(products, (x) => x.updatedAt);
      memoryFallback.suppliers = [...suppliers].sort((a, b) => a.name.localeCompare(b.name));
      memoryFallback.purchaseOrders = sortByDescDate(purchaseOrders, (x) => x.createdAt);
      memoryFallback.sales = sortByDescDate(sales, (x) => x.createdAt);
      memoryFallback.stockMovements = sortByDescDate(stockMovements, (x) => x.createdAt);
      memoryFallback.rateCardServices = [...rateCardServices].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      memoryFallback.proposals = sortByDescDate(proposals, (x) => x.createdAt);
      memoryFallback.calculatorPresets = sortByDescDate(calculatorPresets, (x) => x.createdAt);
      memoryFallback.watermarkPresets = [...watermarkPresets].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      return {
        ok: true,
        usedFallback: true,
        data: {
          settings: memoryFallback.settings,
          activityLog: memoryFallback.activityLog,
          moduleMeta: memoryFallback.moduleMeta,
          products: memoryFallback.products,
          suppliers: memoryFallback.suppliers,
          purchaseOrders: memoryFallback.purchaseOrders,
          sales: memoryFallback.sales,
          stockMovements: memoryFallback.stockMovements,
          rateCardServices: memoryFallback.rateCardServices,
          proposals: memoryFallback.proposals,
          calculatorPresets: memoryFallback.calculatorPresets,
          watermarkPresets: memoryFallback.watermarkPresets,
        },
      };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([...ALL_STORE_NAMES], 'readwrite');

    ALL_STORE_NAMES.forEach((storeName) => tx.objectStore(storeName).clear());

    tx.objectStore(STORES.SETTINGS).put(payload.data.settings);
    nextLogs.forEach((entry) => tx.objectStore(STORES.ACTIVITY_LOG).put(entry));
    payload.data.future_modules_meta.forEach((meta) =>
      tx.objectStore(STORES.FUTURE_MODULES_META).put(meta)
    );
    products.forEach((p) => tx.objectStore(STORES.PRODUCTS).put(p));
    suppliers.forEach((s) => tx.objectStore(STORES.SUPPLIERS).put(s));
    purchaseOrders.forEach((po) => tx.objectStore(STORES.PURCHASE_ORDERS).put(po));
    sales.forEach((sale) => tx.objectStore(STORES.SALES).put(sale));
    stockMovements.forEach((mov) => tx.objectStore(STORES.STOCK_MOVEMENTS).put(mov));
    rateCardServices.forEach((rc) => tx.objectStore(STORES.RATE_CARD_SERVICES).put(rc));
    proposals.forEach((prop) => tx.objectStore(STORES.PROPOSALS).put(prop));
    calculatorPresets.forEach((cp) => tx.objectStore(STORES.CALCULATOR_PRESETS).put(cp));
    watermarkPresets.forEach((wp) => tx.objectStore(STORES.WATERMARK_PRESETS).put(wp));

    await waitForTransaction(tx);

    return {
      ok: true,
      usedFallback: false,
      data: {
        settings: payload.data.settings,
        activityLog: nextLogs,
        moduleMeta: payload.data.future_modules_meta,
        products: sortByDescDate(products, (x) => x.updatedAt),
        suppliers: [...suppliers].sort((a, b) => a.name.localeCompare(b.name)),
        purchaseOrders: sortByDescDate(purchaseOrders, (x) => x.createdAt),
        sales: sortByDescDate(sales, (x) => x.createdAt),
        stockMovements: sortByDescDate(stockMovements, (x) => x.createdAt),
        rateCardServices: [...rateCardServices].sort((a, b) => a.name.localeCompare(b.name)),
        proposals: sortByDescDate(proposals, (x) => x.createdAt),
        calculatorPresets: sortByDescDate(calculatorPresets, (x) => x.createdAt),
        watermarkPresets: [...watermarkPresets].sort((a, b) => a.name.localeCompare(b.name)),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to restore backup into IndexedDB.',
    };
  }
}

export async function loadSampleBusinessDataInDB(): Promise<
  StorageOperationResult<HydratedDatabaseState>
> {
  const sampleSettings = createSampleSettings();
  const sampleMeta = createDefaultModuleMetaList(sampleSettings.enabledModules).map((m) => {
    if (m.moduleId === 'inventory-po') {
      return { ...m, notes: 'Warehouse A & B replenishment workflow active.' };
    }
    if (m.moduleId === 'pos-billing') {
      return { ...m, notes: 'Front counter terminal #1 configured with 8.5% tax rate.' };
    }
    if (m.moduleId === 'proposal-builder') {
      return { ...m, notes: 'B2B hardware + consulting rate cards active.' };
    }
    return m;
  });

  const p2 = createSamplePhase2Dataset();
  const p3 = createSamplePhase3Dataset();
  const now = Date.now();

  const sampleLogs: ActivityLogEntry[] = [
    {
      id: generateId('evt'),
      timestamp: new Date(now).toISOString(),
      actionType: 'SAMPLE_DATA_LOADED',
      area: 'Workspace',
      details:
        'Loaded Meridian Supply Co. with 5 products, 2 suppliers, 2 POs, 2 POS sales, 3 rate cards, 1 proposal, and presets.',
    },
    {
      id: generateId('evt'),
      timestamp: new Date(now - 1000 * 60 * 15).toISOString(),
      actionType: 'POS_SALE_COMPLETED',
      area: 'POS & Billing',
      details: 'Completed INV-5002 (Cash) — 1 line(s), total 96.57.',
    },
    {
      id: generateId('evt'),
      timestamp: new Date(now - 1000 * 60 * 40).toISOString(),
      actionType: 'PROPOSAL_SAVED',
      area: 'Proposals',
      details: 'Created PROP-2001 for Bayfront Grocers LLC (Sent).',
    },
  ];

  try {
    if (fallbackMode) {
      memoryFallback.settings = sampleSettings;
      memoryFallback.moduleMeta = sampleMeta;
      memoryFallback.products = sortByDescDate(p2.products, (x) => x.updatedAt);
      memoryFallback.suppliers = [...p2.suppliers].sort((a, b) => a.name.localeCompare(b.name));
      memoryFallback.purchaseOrders = sortByDescDate(p2.purchaseOrders, (x) => x.createdAt);
      memoryFallback.sales = sortByDescDate(p2.sales, (x) => x.createdAt);
      memoryFallback.stockMovements = sortByDescDate(p2.stockMovements, (x) => x.createdAt);
      memoryFallback.rateCardServices = [...p3.rateCardServices].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      memoryFallback.proposals = sortByDescDate(p3.proposals, (x) => x.createdAt);
      memoryFallback.calculatorPresets = sortByDescDate(
        p3.calculatorPresets,
        (x) => x.createdAt
      );
      memoryFallback.watermarkPresets = [...p3.watermarkPresets].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      memoryFallback.activityLog = sortByDescDate(
        [...sampleLogs, ...memoryFallback.activityLog],
        (x) => x.timestamp
      );

      return {
        ok: true,
        usedFallback: true,
        data: {
          settings: sampleSettings,
          activityLog: memoryFallback.activityLog,
          moduleMeta: sampleMeta,
          products: memoryFallback.products,
          suppliers: memoryFallback.suppliers,
          purchaseOrders: memoryFallback.purchaseOrders,
          sales: memoryFallback.sales,
          stockMovements: memoryFallback.stockMovements,
          rateCardServices: memoryFallback.rateCardServices,
          proposals: memoryFallback.proposals,
          calculatorPresets: memoryFallback.calculatorPresets,
          watermarkPresets: memoryFallback.watermarkPresets,
        },
      };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([...ALL_STORE_NAMES], 'readwrite');

    tx.objectStore(STORES.SETTINGS).put(sampleSettings);
    sampleMeta.forEach((m) => tx.objectStore(STORES.FUTURE_MODULES_META).put(m));

    tx.objectStore(STORES.PRODUCTS).clear();
    tx.objectStore(STORES.SUPPLIERS).clear();
    tx.objectStore(STORES.PURCHASE_ORDERS).clear();
    tx.objectStore(STORES.SALES).clear();
    tx.objectStore(STORES.STOCK_MOVEMENTS).clear();
    tx.objectStore(STORES.RATE_CARD_SERVICES).clear();
    tx.objectStore(STORES.PROPOSALS).clear();
    tx.objectStore(STORES.CALCULATOR_PRESETS).clear();
    tx.objectStore(STORES.WATERMARK_PRESETS).clear();

    p2.products.forEach((p) => tx.objectStore(STORES.PRODUCTS).put(p));
    p2.suppliers.forEach((s) => tx.objectStore(STORES.SUPPLIERS).put(s));
    p2.purchaseOrders.forEach((po) => tx.objectStore(STORES.PURCHASE_ORDERS).put(po));
    p2.sales.forEach((sale) => tx.objectStore(STORES.SALES).put(sale));
    p2.stockMovements.forEach((mov) => tx.objectStore(STORES.STOCK_MOVEMENTS).put(mov));

    p3.rateCardServices.forEach((rc) => tx.objectStore(STORES.RATE_CARD_SERVICES).put(rc));
    p3.proposals.forEach((prop) => tx.objectStore(STORES.PROPOSALS).put(prop));
    p3.calculatorPresets.forEach((cp) => tx.objectStore(STORES.CALCULATOR_PRESETS).put(cp));
    p3.watermarkPresets.forEach((wp) => tx.objectStore(STORES.WATERMARK_PRESETS).put(wp));

    const logStore = tx.objectStore(STORES.ACTIVITY_LOG);
    const existingLogs = await runRequest<ActivityLogEntry[]>(logStore.getAll());
    sampleLogs.forEach((entry) => logStore.put(entry));

    await waitForTransaction(tx);

    return {
      ok: true,
      usedFallback: false,
      data: {
        settings: sampleSettings,
        activityLog: sortByDescDate([...sampleLogs, ...(existingLogs ?? [])], (x) => x.timestamp),
        moduleMeta: sampleMeta,
        products: sortByDescDate(p2.products, (x) => x.updatedAt),
        suppliers: [...p2.suppliers].sort((a, b) => a.name.localeCompare(b.name)),
        purchaseOrders: sortByDescDate(p2.purchaseOrders, (x) => x.createdAt),
        sales: sortByDescDate(p2.sales, (x) => x.createdAt),
        stockMovements: sortByDescDate(p2.stockMovements, (x) => x.createdAt),
        rateCardServices: [...p3.rateCardServices].sort((a, b) => a.name.localeCompare(b.name)),
        proposals: sortByDescDate(p3.proposals, (x) => x.createdAt),
        calculatorPresets: sortByDescDate(p3.calculatorPresets, (x) => x.createdAt),
        watermarkPresets: [...p3.watermarkPresets].sort((a, b) => a.name.localeCompare(b.name)),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to load sample business data.',
    };
  }
}

export async function factoryResetDatabase(): Promise<
  StorageOperationResult<HydratedDatabaseState>
> {
  const defaultSettings = createDefaultSettings();
  const defaultMeta = createDefaultModuleMetaList(defaultSettings.enabledModules);
  const resetLog: ActivityLogEntry = {
    id: generateId('evt'),
    timestamp: new Date().toISOString(),
    actionType: 'FACTORY_RESET',
    area: 'Storage Engine',
    details: 'Cleared all 12 local IndexedDB stores and restored factory BizCore Suite defaults.',
  };

  try {
    if (fallbackMode) {
      memoryFallback.settings = defaultSettings;
      memoryFallback.moduleMeta = defaultMeta;
      memoryFallback.activityLog = [resetLog];
      memoryFallback.products = [];
      memoryFallback.suppliers = [];
      memoryFallback.purchaseOrders = [];
      memoryFallback.sales = [];
      memoryFallback.stockMovements = [];
      memoryFallback.rateCardServices = [];
      memoryFallback.proposals = [];
      memoryFallback.calculatorPresets = [];
      memoryFallback.watermarkPresets = [];
      return {
        ok: true,
        usedFallback: true,
        data: {
          settings: defaultSettings,
          activityLog: [resetLog],
          moduleMeta: defaultMeta,
          products: [],
          suppliers: [],
          purchaseOrders: [],
          sales: [],
          stockMovements: [],
          rateCardServices: [],
          proposals: [],
          calculatorPresets: [],
          watermarkPresets: [],
        },
      };
    }

    const db = await openBizCoreDB();
    const tx = db.transaction([...ALL_STORE_NAMES], 'readwrite');

    ALL_STORE_NAMES.forEach((storeName) => tx.objectStore(storeName).clear());

    tx.objectStore(STORES.SETTINGS).put(defaultSettings);
    tx.objectStore(STORES.ACTIVITY_LOG).put(resetLog);
    defaultMeta.forEach((m) => tx.objectStore(STORES.FUTURE_MODULES_META).put(m));

    await waitForTransaction(tx);

    return {
      ok: true,
      usedFallback: false,
      data: {
        settings: defaultSettings,
        activityLog: [resetLog],
        moduleMeta: defaultMeta,
        products: [],
        suppliers: [],
        purchaseOrders: [],
        sales: [],
        stockMovements: [],
        rateCardServices: [],
        proposals: [],
        calculatorPresets: [],
        watermarkPresets: [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to reset IndexedDB database.',
    };
  }
}

export async function getStorageStatsFromDB(): Promise<StorageStats> {
  let estimatedUsageBytes: number | null = null;
  let estimatedQuotaBytes: number | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      estimatedUsageBytes = estimate.usage ?? null;
      estimatedQuotaBytes = estimate.quota ?? null;
    } catch {
      // Ignore storage estimate permission restrictions
    }
  }

  if (fallbackMode) {
    return {
      dbName: DB_NAME,
      dbVersion: DB_VERSION,
      settingsCount: 1,
      activityLogCount: memoryFallback.activityLog.length,
      moduleMetaCount: memoryFallback.moduleMeta.length,
      productsCount: memoryFallback.products.length,
      suppliersCount: memoryFallback.suppliers.length,
      purchaseOrdersCount: memoryFallback.purchaseOrders.length,
      salesCount: memoryFallback.sales.length,
      stockMovementsCount: memoryFallback.stockMovements.length,
      rateCardServicesCount: memoryFallback.rateCardServices.length,
      proposalsCount: memoryFallback.proposals.length,
      calculatorPresetsCount: memoryFallback.calculatorPresets.length,
      watermarkPresetsCount: memoryFallback.watermarkPresets.length,
      estimatedUsageBytes,
      estimatedQuotaBytes,
    };
  }

  try {
    const db = await openBizCoreDB();
    const tx = db.transaction([...ALL_STORE_NAMES], 'readonly');

    const [
      settingsCount,
      activityLogCount,
      moduleMetaCount,
      productsCount,
      suppliersCount,
      purchaseOrdersCount,
      salesCount,
      stockMovementsCount,
      rateCardServicesCount,
      proposalsCount,
      calculatorPresetsCount,
      watermarkPresetsCount,
    ] = await Promise.all([
      runRequest<number>(tx.objectStore(STORES.SETTINGS).count()),
      runRequest<number>(tx.objectStore(STORES.ACTIVITY_LOG).count()),
      runRequest<number>(tx.objectStore(STORES.FUTURE_MODULES_META).count()),
      runRequest<number>(tx.objectStore(STORES.PRODUCTS).count()),
      runRequest<number>(tx.objectStore(STORES.SUPPLIERS).count()),
      runRequest<number>(tx.objectStore(STORES.PURCHASE_ORDERS).count()),
      runRequest<number>(tx.objectStore(STORES.SALES).count()),
      runRequest<number>(tx.objectStore(STORES.STOCK_MOVEMENTS).count()),
      runRequest<number>(tx.objectStore(STORES.RATE_CARD_SERVICES).count()),
      runRequest<number>(tx.objectStore(STORES.PROPOSALS).count()),
      runRequest<number>(tx.objectStore(STORES.CALCULATOR_PRESETS).count()),
      runRequest<number>(tx.objectStore(STORES.WATERMARK_PRESETS).count()),
    ]);

    return {
      dbName: DB_NAME,
      dbVersion: DB_VERSION,
      settingsCount,
      activityLogCount,
      moduleMetaCount,
      productsCount,
      suppliersCount,
      purchaseOrdersCount,
      salesCount,
      stockMovementsCount,
      rateCardServicesCount,
      proposalsCount,
      calculatorPresetsCount,
      watermarkPresetsCount,
      estimatedUsageBytes,
      estimatedQuotaBytes,
    };
  } catch {
    return {
      dbName: DB_NAME,
      dbVersion: DB_VERSION,
      settingsCount: 0,
      activityLogCount: 0,
      moduleMetaCount: 0,
      productsCount: 0,
      suppliersCount: 0,
      purchaseOrdersCount: 0,
      salesCount: 0,
      stockMovementsCount: 0,
      rateCardServicesCount: 0,
      proposalsCount: 0,
      calculatorPresetsCount: 0,
      watermarkPresetsCount: 0,
      estimatedUsageBytes,
      estimatedQuotaBytes,
    };
  }
}
