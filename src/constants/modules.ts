import {
  BusinessSettings,
  CalculatorPreset,
  CurrencyCode,
  DateFormatOption,
  FutureModuleMeta,
  ModuleDefinition,
  ModuleId,
  Product,
  Proposal,
  PurchaseOrder,
  RateCardService,
  SaleRecord,
  StockMovement,
  Supplier,
  WatermarkPreset,
} from '../types/bizcore';

export const APP_VERSION = '3.0.0';
export const DB_NAME = 'BizCoreSuiteDB';
export const DB_VERSION = 3;

export const CURRENCIES: Array<{
  code: CurrencyCode;
  symbol: string;
  label: string;
}> = [
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'PKR', symbol: 'Rs', label: 'Pakistani Rupee (Rs)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (C$)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
];

export const DATE_FORMATS: Array<{
  value: DateFormatOption;
  label: string;
  example: string;
}> = [
  { value: 'YYYY-MM-DD', label: 'ISO Standard (YYYY-MM-DD)', example: '2026-12-13' },
  { value: 'MM/DD/YYYY', label: 'US Format (MM/DD/YYYY)', example: '12/13/2026' },
  { value: 'DD/MM/YYYY', label: 'International (DD/MM/YYYY)', example: '13/12/2026' },
  { value: 'DD MMM YYYY', label: 'Editorial (DD MMM YYYY)', example: '13 Dec 2026' },
];

export const ACCENT_PRESETS: Array<{ name: string; hex: string }> = [
  { name: 'Cobalt Blue', hex: '#2563eb' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Slate Indigo', hex: '#4338ca' },
  { name: 'Crimson', hex: '#dc2626' },
  { name: 'Amber Gold', hex: '#d97706' },
  { name: 'Charcoal', hex: '#0f172a' },
];

export const MODULE_REGISTRY: ModuleDefinition[] = [
  {
    id: 'inventory-po',
    name: 'Inventory & PO Tracker',
    shortName: 'Inventory & PO',
    phase: 'Phase 2',
    description:
      'SKU catalog, stock-level thresholds, supplier directory, and purchase order lifecycle management.',
    iconName: 'Package',
    plannedCapabilities: [
      'Multi-category SKU ledger with low-stock alert thresholds',
      'Vendor registry and draft-to-received Purchase Order workflow',
      'Printable Purchase Orders & CSV exports synced with Global Settings',
    ],
    reservedStoreNames: ['products', 'suppliers', 'purchase_orders', 'stock_movements'],
    defaultPrefix: 'PO-',
  },
  {
    id: 'pos-billing',
    name: 'POS & Billing',
    shortName: 'POS & Billing',
    phase: 'Phase 2',
    description:
      'Point-of-sale checkout register, itemized invoice receipts, and automatic inventory stock sync.',
    iconName: 'Receipt',
    plannedCapabilities: [
      'Fast SKU/product search checkout synced with live inventory stock',
      'Thermal 80mm & Standard A4 printable receipt view with business logo',
      'Daily sales summary, receipt history lookup, and CSV export',
    ],
    reservedStoreNames: ['sales', 'products', 'stock_movements'],
    defaultPrefix: 'INV-',
  },
  {
    id: 'proposal-builder',
    name: 'Proposal & Rate Card Builder',
    shortName: 'Proposals & Rates',
    phase: 'Phase 3',
    description:
      'Reusable rate card catalog, interactive client quote builder, and branded PDF/print proposals.',
    iconName: 'FileSpreadsheet',
    plannedCapabilities: [
      'Reusable Fixed, Hourly, and Monthly service rate cards + inventory SKU import',
      'White-label client proposals with discounts, taxes, terms, and status tracking',
      'Executive printable / PDF-ready proposal layout with signature block',
    ],
    reservedStoreNames: ['rate_card_services', 'proposals'],
    defaultPrefix: 'PROP-',
  },
  {
    id: 'roi-calculator',
    name: 'ROI / Loan Calculator',
    shortName: 'ROI & Loans',
    phase: 'Phase 3',
    description:
      'Business ROI, Loan/Equipment EMI amortization, and Solar Energy savings estimator with PDF reports.',
    iconName: 'Calculator',
    plannedCapabilities: [
      'Three switchable financial engines: ROI, Loan EMI, and Solar Savings',
      'Interactive charts, monthly amortization tables, and saved presets',
      'Branded client-ready PDF/print financial assessment report',
    ],
    reservedStoreNames: ['calculator_presets'],
    defaultPrefix: 'FIN-',
  },
  {
    id: 'image-watermark',
    name: 'Bulk Image Watermark Studio',
    shortName: 'Watermark Studio',
    phase: 'Phase 3',
    description:
      'Client-side batch image resizing, logo/text watermarking, and instant ZIP archive export.',
    iconName: 'ImagePlus',
    plannedCapabilities: [
      'Multi-image HTML5 Canvas batch processing with live preview',
      'Automatic Global Business Logo, custom PNG, or text watermark overlays',
      'Social/e-commerce resize presets and single-click ZIP download via JSZip',
    ],
    reservedStoreNames: ['watermark_presets'],
    defaultPrefix: 'IMG-',
  },
];

export const DEFAULT_ENABLED_MODULES: Record<ModuleId, boolean> = {
  'inventory-po': true,
  'pos-billing': true,
  'proposal-builder': true,
  'roi-calculator': true,
  'image-watermark': true,
};

export function createDefaultSettings(): BusinessSettings {
  return {
    id: 'global_settings',
    businessName: 'BizCore Suite',
    tagline: 'Modular Business Operating System',
    email: '',
    phone: '',
    address: '',
    website: '',
    logoDataUrl: null,
    currency: 'USD',
    dateFormat: 'YYYY-MM-DD',
    defaultTaxRate: 0,
    allowNegativeStock: false,
    brandAccentColor: '#2563eb',
    theme: 'light',
    enabledModules: { ...DEFAULT_ENABLED_MODULES },
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultModuleMetaList(
  enabledMap: Record<ModuleId, boolean> = DEFAULT_ENABLED_MODULES
): FutureModuleMeta[] {
  const now = new Date().toISOString();
  return MODULE_REGISTRY.map((mod) => ({
    moduleId: mod.id,
    phase: mod.phase,
    enabled: Boolean(enabledMap[mod.id]),
    schemaVersion: 3,
    lastActivatedAt: enabledMap[mod.id] ? now : null,
    recordPrefix: mod.defaultPrefix,
    notes: '',
    reservedStoreNames: [...mod.reservedStoreNames],
    updatedAt: now,
  }));
}

export function createSampleLogoDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" fill="none">
    <rect width="128" height="128" rx="24" fill="#0F172A"/>
    <path d="M36 90V38H64C77.2548 38 88 48.7452 88 62C88 75.2548 77.2548 86 64 86H48" stroke="#38BDF8" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="84" cy="86" r="10" fill="#059669"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function createSampleSettings(): BusinessSettings {
  return {
    id: 'global_settings',
    businessName: 'Meridian Supply Co.',
    tagline: 'Precision Distribution & Commercial Services',
    email: 'operations@meridiansupply.example',
    phone: '+1 (415) 555-0194',
    address: '420 Townsend Street, Suite 310, San Francisco, CA',
    website: 'https://meridiansupply.example',
    logoDataUrl: createSampleLogoDataUrl(),
    currency: 'USD',
    dateFormat: 'DD MMM YYYY',
    defaultTaxRate: 8.5,
    allowNegativeStock: false,
    brandAccentColor: '#059669',
    theme: 'light',
    enabledModules: {
      'inventory-po': true,
      'pos-billing': true,
      'proposal-builder': true,
      'roi-calculator': true,
      'image-watermark': true,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function createSamplePhase2Dataset(): {
  suppliers: Supplier[];
  products: Product[];
  purchaseOrders: PurchaseOrder[];
  sales: SaleRecord[];
  stockMovements: StockMovement[];
} {
  const now = Date.now();
  const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString();

  const suppliers: Supplier[] = [
    {
      id: 'sup_apex_hw',
      name: 'Apex Hardware Distribution',
      contactPerson: 'Elena Vance',
      phone: '+1 (415) 555-0142',
      email: 'orders@apexhw.example',
      address: '890 Harbor Way, Oakland, CA',
      notes: 'Primary supplier for barcode scanners, thermal printers, and POS terminals.',
    },
    {
      id: 'sup_pacific_paper',
      name: 'Pacific Paper & Packaging',
      contactPerson: 'Marcus Chen',
      phone: '+1 (650) 555-0188',
      email: 'sales@pacificpaper.example',
      address: '1200 Industrial Pkwy, South San Francisco, CA',
      notes: 'Net-15 terms on thermal receipt rolls and shipping cartons.',
    },
  ];

  const products: Product[] = [
    {
      id: 'prod_scanner_2d',
      sku: 'HW-SCN-201',
      name: '2D Wireless Barcode Scanner',
      category: 'Hardware',
      unit: 'pcs',
      costPrice: 48.0,
      salePrice: 89.0,
      stockQty: 18,
      reorderLevel: 5,
      supplierId: 'sup_apex_hw',
      updatedAt: iso(-1000 * 60 * 120),
    },
    {
      id: 'prod_thermal_80',
      sku: 'HW-PRT-800',
      name: '80mm Thermal Receipt Printer',
      category: 'Hardware',
      unit: 'pcs',
      costPrice: 112.0,
      salePrice: 185.0,
      stockQty: 4,
      reorderLevel: 5,
      supplierId: 'sup_apex_hw',
      updatedAt: iso(-1000 * 60 * 90),
    },
    {
      id: 'prod_paper_rolls',
      sku: 'SUP-ROL-080',
      name: '80mm Thermal Paper Rolls (Case/24)',
      category: 'Consumables',
      unit: 'box',
      costPrice: 19.5,
      salePrice: 36.0,
      stockQty: 26,
      reorderLevel: 8,
      supplierId: 'sup_pacific_paper',
      updatedAt: iso(-1000 * 60 * 60),
    },
    {
      id: 'prod_cash_drawer',
      sku: 'HW-DRW-410',
      name: 'Heavy-Duty Steel Cash Drawer',
      category: 'Hardware',
      unit: 'pcs',
      costPrice: 64.0,
      salePrice: 119.0,
      stockQty: 0,
      reorderLevel: 3,
      supplierId: 'sup_apex_hw',
      updatedAt: iso(-1000 * 60 * 45),
    },
    {
      id: 'prod_label_pack',
      sku: 'SUP-LBL-500',
      name: 'Adhesive SKU Barcode Labels (500/Roll)',
      category: 'Consumables',
      unit: 'roll',
      costPrice: 7.0,
      salePrice: 16.5,
      stockQty: 6,
      reorderLevel: 10,
      supplierId: 'sup_pacific_paper',
      updatedAt: iso(-1000 * 60 * 30),
    },
  ];

  const purchaseOrders: PurchaseOrder[] = [
    {
      id: 'po_sample_1001',
      poNumber: 'PO-1001',
      supplierId: 'sup_apex_hw',
      status: 'Received',
      items: [
        {
          productId: 'prod_scanner_2d',
          sku: 'HW-SCN-201',
          productName: '2D Wireless Barcode Scanner',
          qty: 10,
          unitCost: 48.0,
          lineTotal: 480.0,
        },
      ],
      subtotal: 480.0,
      taxAmount: 40.8,
      totalAmount: 520.8,
      createdAt: iso(-1000 * 60 * 60 * 48),
      receivedAt: iso(-1000 * 60 * 60 * 24),
    },
    {
      id: 'po_sample_1002',
      poNumber: 'PO-1002',
      supplierId: 'sup_apex_hw',
      status: 'Ordered',
      items: [
        {
          productId: 'prod_cash_drawer',
          sku: 'HW-DRW-410',
          productName: 'Heavy-Duty Steel Cash Drawer',
          qty: 6,
          unitCost: 64.0,
          lineTotal: 384.0,
        },
        {
          productId: 'prod_thermal_80',
          sku: 'HW-PRT-800',
          productName: '80mm Thermal Receipt Printer',
          qty: 5,
          unitCost: 112.0,
          lineTotal: 560.0,
        },
      ],
      subtotal: 944.0,
      taxAmount: 80.24,
      totalAmount: 1024.24,
      createdAt: iso(-1000 * 60 * 180),
      receivedAt: null,
    },
  ];

  const sales: SaleRecord[] = [
    {
      id: 'sale_sample_5001',
      invoiceNumber: 'INV-5001',
      customerName: 'Harborview Roasters',
      customerPhone: '+1 (415) 555-0123',
      items: [
        {
          productId: 'prod_thermal_80',
          sku: 'HW-PRT-800',
          productName: '80mm Thermal Receipt Printer',
          qty: 1,
          unitPrice: 185.0,
          lineTotal: 185.0,
        },
        {
          productId: 'prod_paper_rolls',
          sku: 'SUP-ROL-080',
          productName: '80mm Thermal Paper Rolls (Case/24)',
          qty: 2,
          unitPrice: 36.0,
          lineTotal: 72.0,
        },
      ],
      subtotal: 257.0,
      discountAmount: 12.0,
      taxAmount: 20.83,
      totalAmount: 265.83,
      paymentMethod: 'Card',
      createdAt: iso(-1000 * 60 * 50),
    },
    {
      id: 'sale_sample_5002',
      invoiceNumber: 'INV-5002',
      customerName: 'Walk-in Customer',
      customerPhone: '',
      items: [
        {
          productId: 'prod_scanner_2d',
          sku: 'HW-SCN-201',
          productName: '2D Wireless Barcode Scanner',
          qty: 1,
          unitPrice: 89.0,
          lineTotal: 89.0,
        },
      ],
      subtotal: 89.0,
      discountAmount: 0,
      taxAmount: 7.57,
      totalAmount: 96.57,
      paymentMethod: 'Cash',
      createdAt: iso(-1000 * 60 * 15),
    },
  ];

  const stockMovements: StockMovement[] = [
    {
      id: 'mov_sample_1',
      productId: 'prod_scanner_2d',
      productName: '2D Wireless Barcode Scanner',
      type: 'PO_RECEIVED',
      qtyChange: 10,
      beforeQty: 9,
      afterQty: 19,
      reference: 'PO-1001',
      createdAt: iso(-1000 * 60 * 60 * 24),
    },
    {
      id: 'mov_sample_2',
      productId: 'prod_thermal_80',
      productName: '80mm Thermal Receipt Printer',
      type: 'POS_SALE',
      qtyChange: -1,
      beforeQty: 5,
      afterQty: 4,
      reference: 'INV-5001',
      createdAt: iso(-1000 * 60 * 50),
    },
    {
      id: 'mov_sample_3',
      productId: 'prod_scanner_2d',
      productName: '2D Wireless Barcode Scanner',
      type: 'POS_SALE',
      qtyChange: -1,
      beforeQty: 19,
      afterQty: 18,
      reference: 'INV-5002',
      createdAt: iso(-1000 * 60 * 15),
    },
  ];

  return { suppliers, products, purchaseOrders, sales, stockMovements };
}

export function createSamplePhase3Dataset(): {
  rateCardServices: RateCardService[];
  proposals: Proposal[];
  calculatorPresets: CalculatorPreset[];
  watermarkPresets: WatermarkPreset[];
} {
  const now = Date.now();
  const futureDate = new Date(now + 1000 * 60 * 60 * 24 * 21).toISOString().slice(0, 10);

  const rateCardServices: RateCardService[] = [
    {
      id: 'rc_pos_setup',
      name: 'POS Hardware & Network Commissioning',
      category: 'Implementation',
      description: 'On-site terminal setup, receipt printer calibration, and barcode scanner pairing.',
      billingType: 'Fixed',
      defaultRate: 650,
      defaultQty: 1,
    },
    {
      id: 'rc_staff_training',
      name: 'Operations & Inventory Team Training',
      category: 'Consulting',
      description: 'Hands-on training session for counter staff and warehouse managers.',
      billingType: 'Hourly',
      defaultRate: 125,
      defaultQty: 4,
    },
    {
      id: 'rc_support_retainer',
      name: 'Priority Hardware & Consumables Retainer',
      category: 'Managed Support',
      description: 'Monthly SLA support with next-day thermal paper & hardware replacement.',
      billingType: 'Monthly',
      defaultRate: 290,
      defaultQty: 3,
    },
  ];

  const proposals: Proposal[] = [
    {
      id: 'prop_sample_2001',
      proposalNumber: 'PROP-2001',
      clientName: 'Claire Sterling',
      clientCompany: 'Bayfront Grocers LLC',
      clientEmail: 'claire@bayfrontgrocers.example',
      projectTitle: '2-Lane Retail Checkout & Inventory Rollout',
      validUntil: futureDate,
      items: [
        {
          id: 'pli_1',
          name: '80mm Thermal Receipt Printer',
          description: 'Inventory SKU HW-PRT-800 · High-speed thermal counter printer',
          billingType: 'Fixed',
          qty: 2,
          rate: 185,
          lineTotal: 370,
        },
        {
          id: 'pli_2',
          name: 'POS Hardware & Network Commissioning',
          description: 'On-site terminal setup, receipt printer calibration, and barcode scanner pairing.',
          billingType: 'Fixed',
          qty: 1,
          rate: 650,
          lineTotal: 650,
        },
        {
          id: 'pli_3',
          name: 'Operations & Inventory Team Training',
          description: 'Hands-on training session for counter staff and warehouse managers.',
          billingType: 'Hourly',
          qty: 4,
          rate: 125,
          lineTotal: 500,
        },
      ],
      discountAmount: 100,
      taxAmount: 120.7,
      totalAmount: 1540.7,
      terms:
        '50% deposit due upon acceptance. Remaining balance net 15 days upon hardware delivery and commissioning sign-off.',
      status: 'Sent',
      createdAt: new Date(now - 1000 * 60 * 60 * 6).toISOString(),
    },
  ];

  const calculatorPresets: CalculatorPreset[] = [
    {
      id: 'calc_sample_roi',
      presetName: 'Retail Automation 12-Month ROI',
      mode: 'roi',
      inputs: {
        initialInvestment: 4500,
        monthlyCost: 220,
        monthlyRevenue: 1350,
        months: 12,
      },
      createdAt: new Date(now - 1000 * 60 * 60 * 12).toISOString(),
    },
    {
      id: 'calc_sample_loan',
      presetName: 'Warehouse Equipment Financing (36m)',
      mode: 'loan',
      inputs: {
        principal: 18000,
        annualRate: 7.5,
        tenureValue: 36,
        tenureUnit: 'months',
      },
      createdAt: new Date(now - 1000 * 60 * 60 * 24).toISOString(),
    },
  ];

  const watermarkPresets: WatermarkPreset[] = [
    {
      id: 'wm_sample_ecom',
      name: 'E-Commerce Catalog Square (Logo BR)',
      position: 'bottom-right',
      opacity: 75,
      scalePercent: 18,
      marginPx: 24,
      targetWidth: 1000,
      targetHeight: 1000,
      outputFormat: 'image/webp',
      quality: 0.88,
      sourceMode: 'global-logo',
      customText: 'Meridian Supply Co.',
      textColor: '#ffffff',
      fontSizePx: 32,
    },
    {
      id: 'wm_sample_ig',
      name: 'Instagram Square Branded',
      position: 'bottom-left',
      opacity: 85,
      scalePercent: 16,
      marginPx: 28,
      targetWidth: 1080,
      targetHeight: 1080,
      outputFormat: 'image/jpeg',
      quality: 0.9,
      sourceMode: 'global-logo',
      customText: 'Meridian Supply Co.',
      textColor: '#ffffff',
      fontSizePx: 36,
    },
  ];

  return { rateCardServices, proposals, calculatorPresets, watermarkPresets };
}
