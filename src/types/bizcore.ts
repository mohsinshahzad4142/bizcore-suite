export type CurrencyCode = 'USD' | 'PKR' | 'EUR' | 'GBP' | 'AED' | 'CAD' | 'AUD' | 'INR';

export type DateFormatOption = 'YYYY-MM-DD' | 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'DD MMM YYYY';

export type ThemeMode = 'light' | 'dark';

export type ModuleId =
  | 'inventory-po'
  | 'pos-billing'
  | 'proposal-builder'
  | 'roi-calculator'
  | 'image-watermark';

export type ModulePhase = 'Phase 2' | 'Phase 3';

export type CoreViewId = 'dashboard' | 'settings' | 'backup';
export type ActiveView = CoreViewId | ModuleId;

export interface BusinessSettings {
  id: 'global_settings';
  businessName: string;
  tagline: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  logoDataUrl: string | null;
  currency: CurrencyCode;
  dateFormat: DateFormatOption;
  defaultTaxRate: number;
  allowNegativeStock: boolean;
  brandAccentColor: string;
  theme: ThemeMode;
  enabledModules: Record<ModuleId, boolean>;
  updatedAt: string;
}

export type ActivityActionType =
  | 'SYSTEM_INIT'
  | 'SETTINGS_UPDATED'
  | 'LOGO_UPDATED'
  | 'MODULE_TOGGLED'
  | 'MODULE_CONFIG_UPDATED'
  | 'PRODUCT_CREATED'
  | 'PRODUCT_UPDATED'
  | 'PRODUCT_DELETED'
  | 'STOCK_ADJUSTED'
  | 'SUPPLIER_SAVED'
  | 'SUPPLIER_DELETED'
  | 'PO_CREATED'
  | 'PO_RECEIVED'
  | 'POS_SALE_COMPLETED'
  | 'RATE_CARD_SAVED'
  | 'RATE_CARD_DELETED'
  | 'PROPOSAL_SAVED'
  | 'PROPOSAL_STATUS_UPDATED'
  | 'PROPOSAL_DELETED'
  | 'CALC_PRESET_SAVED'
  | 'CALC_PRESET_DELETED'
  | 'WATERMARK_PRESET_SAVED'
  | 'WATERMARK_PRESET_DELETED'
  | 'WATERMARK_BATCH_EXPORTED'
  | 'BACKUP_EXPORTED'
  | 'BACKUP_RESTORED'
  | 'SAMPLE_DATA_LOADED'
  | 'FACTORY_RESET';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actionType: ActivityActionType;
  area: string;
  details: string;
}

export interface FutureModuleMeta {
  moduleId: ModuleId;
  phase: ModulePhase;
  enabled: boolean;
  schemaVersion: number;
  lastActivatedAt: string | null;
  recordPrefix: string;
  notes: string;
  reservedStoreNames: string[];
  updatedAt: string;
}

export interface ModuleDefinition {
  id: ModuleId;
  name: string;
  shortName: string;
  phase: ModulePhase;
  description: string;
  iconName: 'Package' | 'Receipt' | 'FileSpreadsheet' | 'Calculator' | 'ImagePlus';
  plannedCapabilities: string[];
  reservedStoreNames: string[];
  defaultPrefix: string;
}

/* ---------------- Phase 2 Domain Entities ---------------- */

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  stockQty: number;
  reorderLevel: number;
  supplierId: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

export type PurchaseOrderStatus = 'Draft' | 'Ordered' | 'Received' | 'Cancelled';

export interface PurchaseOrderItem {
  productId: string;
  sku: string;
  productName: string;
  qty: number;
  unitCost: number;
  lineTotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  createdAt: string;
  receivedAt: string | null;
}

export type PaymentMethod = 'Cash' | 'Card' | 'Bank Transfer' | 'Mobile Wallet';

export interface SaleItem {
  productId: string;
  sku: string;
  productName: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SaleRecord {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  items: SaleItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export type StockMovementType =
  | 'INITIAL_STOCK'
  | 'ADJUSTMENT'
  | 'PO_RECEIVED'
  | 'POS_SALE';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  qtyChange: number;
  beforeQty: number;
  afterQty: number;
  reference: string;
  createdAt: string;
}

/* ---------------- Phase 3 Domain Entities ---------------- */

export type BillingType = 'Fixed' | 'Hourly' | 'Monthly';

export interface RateCardService {
  id: string;
  name: string;
  category: string;
  description: string;
  billingType: BillingType;
  defaultRate: number;
  defaultQty: number;
}

export type ProposalStatus = 'Draft' | 'Sent' | 'Accepted' | 'Rejected';

export interface ProposalLineItem {
  id: string;
  name: string;
  description: string;
  billingType: BillingType;
  qty: number;
  rate: number;
  lineTotal: number;
}

export interface Proposal {
  id: string;
  proposalNumber: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  projectTitle: string;
  validUntil: string;
  items: ProposalLineItem[];
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  terms: string;
  status: ProposalStatus;
  createdAt: string;
}

export type CalculatorMode = 'roi' | 'loan' | 'solar';

export interface CalculatorPreset {
  id: string;
  presetName: string;
  mode: CalculatorMode;
  inputs: Record<string, number | string>;
  createdAt: string;
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-right'
  | 'tiled';

export type WatermarkSourceMode = 'global-logo' | 'custom-image' | 'text' | 'none';
export type WatermarkOutputFormat = 'image/webp' | 'image/jpeg' | 'image/png';

export interface WatermarkPreset {
  id: string;
  name: string;
  position: WatermarkPosition;
  opacity: number;
  scalePercent: number;
  marginPx: number;
  targetWidth: number | null;
  targetHeight: number | null;
  outputFormat: WatermarkOutputFormat;
  quality: number;
  sourceMode?: WatermarkSourceMode;
  customText?: string;
  textColor?: string;
  fontSizePx?: number;
}

/* ---------------- Backup & Storage Health ---------------- */

export interface BackupPayload {
  appName: 'BizCore Suite';
  appVersion: string;
  schemaVersion: number;
  exportedAt: string;
  data: {
    settings: BusinessSettings;
    activity_log: ActivityLogEntry[];
    future_modules_meta: FutureModuleMeta[];
    products?: Product[];
    suppliers?: Supplier[];
    purchase_orders?: PurchaseOrder[];
    sales?: SaleRecord[];
    stock_movements?: StockMovement[];
    rate_card_services?: RateCardService[];
    proposals?: Proposal[];
    calculator_presets?: CalculatorPreset[];
    watermark_presets?: WatermarkPreset[];
  };
}

export type StorageHealthStatus = 'connecting' | 'active' | 'error' | 'fallback';

export interface StorageStats {
  dbName: string;
  dbVersion: number;
  settingsCount: number;
  activityLogCount: number;
  moduleMetaCount: number;
  productsCount: number;
  suppliersCount: number;
  purchaseOrdersCount: number;
  salesCount: number;
  stockMovementsCount: number;
  rateCardServicesCount: number;
  proposalsCount: number;
  calculatorPresetsCount: number;
  watermarkPresetsCount: number;
  estimatedUsageBytes: number | null;
  estimatedQuotaBytes: number | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
