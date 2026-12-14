import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  History,
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useBizCore } from '../../context/BizCoreContext';
import {
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  StockMovementType,
  Supplier,
} from '../../types/bizcore';
import { downloadCsvFile } from '../../utils/csv';
import { formatCurrency, formatDateTimeByPreference } from '../../utils/formatting';
import { ConfirmModal } from '../ConfirmModal';
import { PrintablePoModal } from './PrintablePoModal';

type InventoryTab = 'products' | 'suppliers' | 'purchase-orders' | 'movements';

export const InventoryView: React.FC = () => {
  const {
    settings,
    products,
    suppliers,
    purchaseOrders,
    stockMovements,
    moduleMeta,
    inventoryLowStockPreset,
    setInventoryLowStockPreset,
    saveProduct,
    adjustProductStock,
    deleteProduct,
    saveSupplier,
    deleteSupplier,
    savePurchaseOrder,
    receivePurchaseOrder,
    pushToast,
    isSaving,
  } = useBizCore();

  const [activeTab, setActiveTab] = useState<InventoryTab>('products');

  // Products filters & modals
  const [prodSearch, setProdSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(inventoryLowStockPreset);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteProdTarget, setDeleteProdTarget] = useState<Product | null>(null);
  const [adjustModal, setAdjustModal] = useState<{
    product: Product;
    delta: number;
    reason: string;
  } | null>(null);

  // Product Form State
  const [prodForm, setProdForm] = useState({
    sku: '',
    name: '',
    category: 'General',
    unit: 'pcs',
    costPrice: '0',
    salePrice: '0',
    stockQty: '0',
    reorderLevel: '5',
    supplierId: '',
  });

  // Supplier state
  const [supSearch, setSupSearch] = useState('');
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [deleteSupTarget, setDeleteSupTarget] = useState<Supplier | null>(null);
  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
  });

  // PO state
  const [poStatusFilter, setPoStatusFilter] = useState<'ALL' | PurchaseOrderStatus>('ALL');
  const [poBuilderOpen, setPoBuilderOpen] = useState(false);
  const [poFormSupplierId, setPoFormSupplierId] = useState('');
  const [poFormNumber, setPoFormNumber] = useState('');
  const [poFormStatus, setPoFormStatus] = useState<'Draft' | 'Ordered'>('Ordered');
  const [poFormItems, setPoFormItems] = useState<PurchaseOrderItem[]>([]);
  const [printablePo, setPrintablePo] = useState<PurchaseOrder | null>(null);

  // Stock movements filter
  const [movSearch, setMovSearch] = useState('');
  const [movTypeFilter, setMovTypeFilter] = useState<'ALL' | StockMovementType>('ALL');

  useEffect(() => {
    if (inventoryLowStockPreset) {
      setActiveTab('products');
      setLowStockOnly(true);
      setInventoryLowStockPreset(false);
    }
  }, [inventoryLowStockPreset, setInventoryLowStockPreset]);

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (lowStockOnly && p.stockQty > p.reorderLevel) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, categoryFilter, lowStockOnly, prodSearch]);

  const filteredSuppliers = useMemo(() => {
    const q = supSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [suppliers, supSearch]);

  const filteredPOs = useMemo(() => {
    if (poStatusFilter === 'ALL') return purchaseOrders;
    return purchaseOrders.filter((po) => po.status === poStatusFilter);
  }, [purchaseOrders, poStatusFilter]);

  const filteredMovements = useMemo(() => {
    const q = movSearch.trim().toLowerCase();
    return stockMovements.filter((m) => {
      if (movTypeFilter !== 'ALL' && m.type !== movTypeFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q) ||
        m.type.toLowerCase().includes(q)
      );
    });
  }, [stockMovements, movTypeFilter, movSearch]);

  const openNewProductModal = () => {
    setEditingProduct(null);
    setProdForm({
      sku: `SKU-${String(products.length + 101)}`,
      name: '',
      category: categories[0] ?? 'General',
      unit: 'pcs',
      costPrice: '0',
      salePrice: '0',
      stockQty: '0',
      reorderLevel: '5',
      supplierId: suppliers[0]?.id ?? '',
    });
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setProdForm({
      sku: prod.sku,
      name: prod.name,
      category: prod.category,
      unit: prod.unit,
      costPrice: String(prod.costPrice),
      salePrice: String(prod.salePrice),
      stockQty: String(prod.stockQty),
      reorderLevel: String(prod.reorderLevel),
      supplierId: prod.supplierId,
    });
    setProductModalOpen(true);
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sku = prodForm.sku.trim();
    const name = prodForm.name.trim();
    if (!sku || !name) return;

    const ok = await saveProduct(
      {
        id: editingProduct?.id,
        sku,
        name,
        category: prodForm.category.trim() || 'General',
        unit: prodForm.unit.trim() || 'pcs',
        costPrice: Math.max(0, parseFloat(prodForm.costPrice) || 0),
        salePrice: Math.max(0, parseFloat(prodForm.salePrice) || 0),
        stockQty: Math.max(0, parseInt(prodForm.stockQty, 10) || 0),
        reorderLevel: Math.max(0, parseInt(prodForm.reorderLevel, 10) || 0),
        supplierId: prodForm.supplierId,
      },
      editingProduct ? 'Manual product edit' : 'New SKU added'
    );

    if (ok) setProductModalOpen(false);
  };

  const openNewSupplierModal = () => {
    setEditingSupplier(null);
    setSupForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
    });
    setSupplierModalOpen(true);
  };

  const openEditSupplierModal = (sup: Supplier) => {
    setEditingSupplier(sup);
    setSupForm({
      name: sup.name,
      contactPerson: sup.contactPerson,
      phone: sup.phone,
      email: sup.email,
      address: sup.address,
      notes: sup.notes,
    });
    setSupplierModalOpen(true);
  };

  const handleSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supForm.name.trim()) return;
    const saved = await saveSupplier({
      id: editingSupplier?.id,
      name: supForm.name.trim(),
      contactPerson: supForm.contactPerson.trim(),
      phone: supForm.phone.trim(),
      email: supForm.email.trim(),
      address: supForm.address.trim(),
      notes: supForm.notes.trim(),
    });
    if (saved) {
      setSupplierModalOpen(false);
      setSelectedSupplierId(saved.id);
    }
  };

  const openNewPoBuilder = () => {
    const invMeta = moduleMeta.find((m) => m.moduleId === 'inventory-po');
    const prefix = invMeta?.recordPrefix || 'PO-';
    const nextNum = 1001 + purchaseOrders.length;
    setPoFormNumber(`${prefix}${nextNum}`);
    setPoFormSupplierId(suppliers[0]?.id ?? '');
    setPoFormStatus('Ordered');
    if (products.length > 0) {
      const first = products[0];
      setPoFormItems([
        {
          productId: first.id,
          sku: first.sku,
          productName: first.name,
          qty: 5,
          unitCost: first.costPrice,
          lineTotal: Number((5 * first.costPrice).toFixed(2)),
        },
      ]);
    } else {
      setPoFormItems([]);
    }
    setPoBuilderOpen(true);
  };

  const addPoLineItem = () => {
    if (products.length === 0) return;
    const prod = products[0];
    setPoFormItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        qty: 1,
        unitCost: prod.costPrice,
        lineTotal: prod.costPrice,
      },
    ]);
  };

  const updatePoLineProduct = (index: number, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setPoFormItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              productId: prod.id,
              sku: prod.sku,
              productName: prod.name,
              qty: item.qty,
              unitCost: prod.costPrice,
              lineTotal: Number((item.qty * prod.costPrice).toFixed(2)),
            }
          : item
      )
    );
  };

  const updatePoLineField = (index: number, field: 'qty' | 'unitCost', rawVal: string) => {
    const num = Math.max(field === 'qty' ? 1 : 0, parseFloat(rawVal) || 0);
    setPoFormItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const qty = field === 'qty' ? Math.round(num) : item.qty;
        const unitCost = field === 'unitCost' ? num : item.unitCost;
        return {
          ...item,
          qty,
          unitCost,
          lineTotal: Number((qty * unitCost).toFixed(2)),
        };
      })
    );
  };

  const poSubtotal = useMemo(
    () => Number(poFormItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)),
    [poFormItems]
  );
  const poTaxAmount = useMemo(
    () => Number(((poSubtotal * settings.defaultTaxRate) / 100).toFixed(2)),
    [poSubtotal, settings.defaultTaxRate]
  );
  const poTotal = useMemo(
    () => Number((poSubtotal + poTaxAmount).toFixed(2)),
    [poSubtotal, poTaxAmount]
  );

  const handleCreatePoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poFormSupplierId) {
      pushToast({
        type: 'error',
        title: 'Supplier Required',
        description: 'Please add and select a supplier before saving a Purchase Order.',
      });
      return;
    }
    if (poFormItems.length === 0) {
      pushToast({
        type: 'error',
        title: 'Line Items Required',
        description: 'Add at least one product line item to the Purchase Order.',
      });
      return;
    }

    const saved = await savePurchaseOrder({
      poNumber: poFormNumber.trim() || `PO-${Date.now()}`,
      supplierId: poFormSupplierId,
      status: poFormStatus,
      items: poFormItems,
      subtotal: poSubtotal,
      taxAmount: poTaxAmount,
      totalAmount: poTotal,
    });

    if (saved) setPoBuilderOpen(false);
  };

  const handleExportProductsCsv = () => {
    downloadCsvFile(
      `bizcore-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'SKU',
        'Name',
        'Category',
        'Unit',
        'Cost Price',
        'Sale Price',
        'Stock Qty',
        'Reorder Level',
        'Status',
        'Supplier',
        'Updated At',
      ],
      filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.unit,
        p.costPrice.toFixed(2),
        p.salePrice.toFixed(2),
        p.stockQty,
        p.reorderLevel,
        p.stockQty <= 0 ? 'Out of Stock' : p.stockQty <= p.reorderLevel ? 'Low Stock' : 'In Stock',
        supplierMap.get(p.supplierId)?.name ?? '',
        p.updatedAt,
      ])
    );
    pushToast({
      type: 'success',
      title: 'Inventory CSV Exported',
      description: `Exported ${filteredProducts.length} product record(s).`,
    });
  };

  const handleExportPosCsv = () => {
    downloadCsvFile(
      `bizcore-purchase-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'PO Number',
        'Supplier',
        'Status',
        'Line Count',
        'Subtotal',
        'Tax Amount',
        'Total Amount',
        'Currency',
        'Created At',
        'Received At',
      ],
      filteredPOs.map((po) => [
        po.poNumber,
        supplierMap.get(po.supplierId)?.name ?? 'Unknown',
        po.status,
        po.items.length,
        po.subtotal.toFixed(2),
        po.taxAmount.toFixed(2),
        po.totalAmount.toFixed(2),
        settings.currency,
        po.createdAt,
        po.receivedAt ?? '',
      ])
    );
    pushToast({
      type: 'success',
      title: 'Purchase Orders CSV Exported',
      description: `Exported ${filteredPOs.length} purchase order(s).`,
    });
  };

  const handleExportMovementsCsv = () => {
    downloadCsvFile(
      `bizcore-stock-movements-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Product', 'Type', 'Qty Change', 'Before Qty', 'After Qty', 'Reference'],
      filteredMovements.map((m) => [
        m.createdAt,
        m.productName,
        m.type,
        m.qtyChange,
        m.beforeQty,
        m.afterQty,
        m.reference,
      ])
    );
    pushToast({
      type: 'success',
      title: 'Movements CSV Exported',
      description: `Exported ${filteredMovements.length} stock movement(s).`,
    });
  };

  const lowStockCount = products.filter((p) => p.stockQty <= p.reorderLevel).length;
  const openPoCount = purchaseOrders.filter(
    (po) => po.status === 'Draft' || po.status === 'Ordered'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Inventory &amp; Purchase Order Tracker
          </h1>
          <p className="tabular-nums mt-1 text-sm text-slate-600 dark:text-slate-400">
            {products.length} SKU(s) · {lowStockCount} low-stock alert(s) · {openPoCount} open PO(s)
          </p>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          {(
            [
              { id: 'products', label: 'Products & Stock', icon: Package },
              { id: 'suppliers', label: 'Suppliers', icon: Truck },
              { id: 'purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
              { id: 'movements', label: 'Stock Movements', icon: History },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`focus-accent flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PRODUCTS & STOCK */}
      {activeTab === 'products' && (
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="Search SKU or name..."
                  aria-label="Search products"
                  className="focus-accent w-56 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setLowStockOnly((prev) => !prev)}
                className={`focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  lowStockOnly
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Low Stock Only ({lowStockCount})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportProductsCsv}
                disabled={filteredProducts.length === 0}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export Stock CSV</span>
              </button>

              <button
                type="button"
                onClick={openNewProductModal}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Product</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {filteredProducts.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Cost</th>
                      <th className="px-4 py-3 text-right">Sale Price</th>
                      <th className="px-4 py-3 text-center">Stock Adjust</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredProducts.map((prod) => {
                      const status =
                        prod.stockQty <= 0
                          ? 'Out of Stock'
                          : prod.stockQty <= prod.reorderLevel
                          ? 'Low Stock'
                          : 'In Stock';

                      return (
                        <tr
                          key={prod.id}
                          className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {prod.sku}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {prod.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Reorder at {prod.reorderLevel} {prod.unit}
                              {supplierMap.get(prod.supplierId)
                                ? ` · ${supplierMap.get(prod.supplierId)!.name}`
                                : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {prod.category}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {formatCurrency(prod.costPrice, settings.currency)}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {formatCurrency(prod.salePrice, settings.currency)}
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={prod.stockQty <= 0}
                                onClick={() =>
                                  setAdjustModal({
                                    product: prod,
                                    delta: -1,
                                    reason: 'Manual stock reduction',
                                  })
                                }
                                title="Decrease stock"
                                aria-label={`Decrease ${prod.name} stock`}
                                className="focus-accent flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span className="tabular-nums min-w-12 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {prod.stockQty} {prod.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setAdjustModal({
                                    product: prod,
                                    delta: 1,
                                    reason: 'Manual stock replenishment',
                                  })
                                }
                                title="Increase stock"
                                aria-label={`Increase ${prod.name} stock`}
                                className="focus-accent flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                                status === 'In Stock'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : status === 'Low Stock'
                                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditProductModal(prod)}
                                aria-label={`Edit ${prod.name}`}
                                className="focus-accent rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteProdTarget(prod)}
                                aria-label={`Delete ${prod.name}`}
                                className="focus-accent rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {products.length === 0 ? 'No inventory products yet' : 'No matching products'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {products.length === 0
                    ? 'Add your first product SKU or load demo data from Workspace Actions.'
                    : 'Clear your search query or low-stock filter to view all items.'}
                </p>
                {products.length === 0 && (
                  <button
                    type="button"
                    onClick={openNewProductModal}
                    className="focus-accent mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--brand-accent)',
                      color: 'var(--brand-accent-contrast)',
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add First Product</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: SUPPLIERS DIRECTORY */}
      {activeTab === 'suppliers' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={supSearch}
                  onChange={(e) => setSupSearch(e.target.value)}
                  placeholder="Search suppliers..."
                  aria-label="Search suppliers"
                  className="focus-accent w-64 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={openNewSupplierModal}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Supplier</span>
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {filteredSuppliers.length > 0 ? (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredSuppliers.map((sup) => {
                    const poCount = purchaseOrders.filter((po) => po.supplierId === sup.id).length;
                    const isSelected = selectedSupplierId === sup.id;
                    return (
                      <div
                        key={sup.id}
                        className={`flex items-start justify-between gap-4 p-4 transition-colors ${
                          isSelected
                            ? 'bg-slate-50 dark:bg-slate-800/60'
                            : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedSupplierId(sup.id)}
                          className="focus-accent min-w-0 flex-1 text-left"
                        >
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {sup.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {[sup.contactPerson, sup.phone, sup.email].filter(Boolean).join(' · ') ||
                              'No contact details'}
                          </p>
                          {sup.address && (
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {sup.address}
                            </p>
                          )}
                          <p className="tabular-nums mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                            {poCount} Purchase Order(s)
                          </p>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditSupplierModal(sup)}
                            aria-label={`Edit ${sup.name}`}
                            className="focus-accent rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSupTarget(sup)}
                            aria-label={`Delete ${sup.name}`}
                            className="focus-accent rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-10 text-center">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    No suppliers found
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Add vendors here to link them with products and purchase orders.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Linked Supplier PO History Panel */}
          <aside className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Supplier PO History
            </h2>
            {selectedSupplierId && supplierMap.get(selectedSupplierId) ? (
              <div className="mt-3 space-y-4">
                <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {supplierMap.get(selectedSupplierId)!.name}
                  </p>
                  {supplierMap.get(selectedSupplierId)!.notes && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {supplierMap.get(selectedSupplierId)!.notes}
                    </p>
                  )}
                </div>

                {purchaseOrders.filter((po) => po.supplierId === selectedSupplierId).length > 0 ? (
                  <ul className="space-y-2.5">
                    {purchaseOrders
                      .filter((po) => po.supplierId === selectedSupplierId)
                      .map((po) => (
                        <li
                          key={po.id}
                          className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs last:border-0 dark:border-slate-800"
                        >
                          <div>
                            <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {po.poNumber}
                            </p>
                            <p className="tabular-nums text-slate-500 dark:text-slate-400">
                              {po.status} ·{' '}
                              {formatDateTimeByPreference(po.createdAt, settings.dateFormat)}
                            </p>
                          </div>
                          <span className="tabular-nums font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(po.totalAmount, settings.currency)}
                          </span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No purchase orders recorded for this supplier yet.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Select any supplier from the directory to inspect linked purchase orders.
              </p>
            )}
          </aside>
        </section>
      )}

      {/* TAB 3: PURCHASE ORDERS */}
      {activeTab === 'purchase-orders' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {(['ALL', 'Draft', 'Ordered', 'Received'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setPoStatusFilter(status)}
                  className={`focus-accent rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    poStatusFilter === status
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {status === 'ALL' ? 'All POs' : status}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportPosCsv}
                disabled={filteredPOs.length === 0}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export POs CSV</span>
              </button>
              <button
                type="button"
                onClick={openNewPoBuilder}
                className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Purchase Order</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {filteredPOs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                      <th className="px-4 py-3">PO #</th>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3">Items</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredPOs.map((po) => (
                      <tr
                        key={po.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {po.poNumber}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
                          {supplierMap.get(po.supplierId)?.name ?? 'Unknown Supplier'}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {po.items.length} line(s) ·{' '}
                          {po.items.reduce((acc, i) => acc + i.qty, 0)} units
                        </td>
                        <td className="tabular-nums px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTimeByPreference(po.createdAt, settings.dateFormat)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatCurrency(po.totalAmount, settings.currency)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                              po.status === 'Received'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : po.status === 'Ordered'
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {po.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {po.status !== 'Received' && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void receivePurchaseOrder(po.id)}
                                className="focus-accent inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-90"
                                style={{
                                  backgroundColor: 'var(--brand-accent)',
                                  color: 'var(--brand-accent-contrast)',
                                }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Mark as Received</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPrintablePo(po)}
                              className="focus-accent inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Print / PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No purchase orders yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Create a purchase order to replenish stock from a supplier.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: STOCK MOVEMENTS */}
      {activeTab === 'movements' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={movSearch}
                  onChange={(e) => setMovSearch(e.target.value)}
                  placeholder="Search product or reference..."
                  aria-label="Search stock movements"
                  className="focus-accent w-60 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                value={movTypeFilter}
                onChange={(e) => setMovTypeFilter(e.target.value as 'ALL' | StockMovementType)}
                aria-label="Filter movement type"
                className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All Types</option>
                <option value="PO_RECEIVED">PO Received</option>
                <option value="POS_SALE">POS Sale</option>
                <option value="ADJUSTMENT">Manual Adjustment</option>
                <option value="INITIAL_STOCK">Initial Stock</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportMovementsCsv}
              disabled={filteredMovements.length === 0}
              className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Movements CSV</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {filteredMovements.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Movement</th>
                      <th className="px-4 py-3 text-right">Delta</th>
                      <th className="px-4 py-3 text-right">Before → After</th>
                      <th className="px-4 py-3">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredMovements.map((mov) => (
                      <tr
                        key={mov.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="tabular-nums px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTimeByPreference(mov.createdAt, settings.dateFormat)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {mov.productName}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {mov.type.replace(/_/g, ' ')}
                        </td>
                        <td
                          className={`tabular-nums px-4 py-3 text-right font-mono text-xs font-semibold whitespace-nowrap ${
                            mov.qtyChange > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {mov.qtyChange > 0 ? `+${mov.qtyChange}` : mov.qtyChange}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {mov.beforeQty} → {mov.afterQty}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                          {mov.reference}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No stock movements recorded
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Stock adjustments, PO receipts, and POS sales will automatically log here.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* PRODUCT ADD/EDIT MODAL */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleProductSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="focus-accent rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  SKU
                </label>
                <input
                  type="text"
                  required
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <input
                  type="text"
                  value={prodForm.category}
                  onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Cost Price ({settings.currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={prodForm.costPrice}
                  onChange={(e) => setProdForm({ ...prodForm, costPrice: e.target.value })}
                  className="focus-accent tabular-nums mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sale Price ({settings.currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={prodForm.salePrice}
                  onChange={(e) => setProdForm({ ...prodForm, salePrice: e.target.value })}
                  className="focus-accent tabular-nums mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min="0"
                  value={prodForm.stockQty}
                  onChange={(e) => setProdForm({ ...prodForm, stockQty: e.target.value })}
                  className="focus-accent tabular-nums mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reorder Level
                </label>
                <input
                  type="number"
                  min="0"
                  value={prodForm.reorderLevel}
                  onChange={(e) => setProdForm({ ...prodForm, reorderLevel: e.target.value })}
                  className="focus-accent tabular-nums mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Unit (e.g., pcs, box, kg)
                </label>
                <input
                  type="text"
                  value={prodForm.unit}
                  onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Primary Supplier
                </label>
                <select
                  value={prodForm.supplierId}
                  onChange={(e) => setProdForm({ ...prodForm, supplierId: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">Unassigned</option>
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="focus-accent rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="focus-accent rounded-lg px-4 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                {editingProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QUICK STOCK ADJUSTMENT MODAL */}
      {adjustModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adjustProductStock(
                adjustModal.product.id,
                adjustModal.delta,
                adjustModal.reason
              );
              if (ok) setAdjustModal(null);
            }}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Adjust Stock · {adjustModal.product.name}
            </h2>
            <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
              Current stock: {adjustModal.product.stockQty} {adjustModal.product.unit} → New:{' '}
              {adjustModal.product.stockQty + adjustModal.delta} {adjustModal.product.unit}
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Quantity Change (positive or negative)
                </label>
                <input
                  type="number"
                  required
                  value={adjustModal.delta}
                  onChange={(e) =>
                    setAdjustModal({
                      ...adjustModal,
                      delta: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="focus-accent tabular-nums mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Reason Note (logged in stock_movements)
                </label>
                <input
                  type="text"
                  required
                  value={adjustModal.reason}
                  onChange={(e) => setAdjustModal({ ...adjustModal, reason: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAdjustModal(null)}
                className="focus-accent rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || adjustModal.delta === 0}
                className="focus-accent rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUPPLIER ADD/EDIT MODAL */}
      {supplierModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSupplierSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
              </h2>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="focus-accent rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Supplier Name
                </label>
                <input
                  type="text"
                  required
                  value={supForm.name}
                  onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={supForm.contactPerson}
                  onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Phone
                </label>
                <input
                  type="tel"
                  value={supForm.phone}
                  onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  value={supForm.email}
                  onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Address
                </label>
                <input
                  type="text"
                  value={supForm.address}
                  onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={supForm.notes}
                  onChange={(e) => setSupForm({ ...supForm, notes: e.target.value })}
                  className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="focus-accent rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="focus-accent rounded-lg px-4 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                {editingSupplier ? 'Save Supplier' : 'Add Supplier'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PURCHASE ORDER BUILDER MODAL */}
      {poBuilderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreatePoSubmit}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Create Purchase Order
              </h2>
              <button
                type="button"
                onClick={() => setPoBuilderOpen(false)}
                className="focus-accent rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    PO Number
                  </label>
                  <input
                    type="text"
                    required
                    value={poFormNumber}
                    onChange={(e) => setPoFormNumber(e.target.value)}
                    className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Supplier
                  </label>
                  <select
                    required
                    value={poFormSupplierId}
                    onChange={(e) => setPoFormSupplierId(e.target.value)}
                    className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Initial Status
                  </label>
                  <select
                    value={poFormStatus}
                    onChange={(e) => setPoFormStatus(e.target.value as 'Draft' | 'Ordered')}
                    className="focus-accent mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Ordered">Ordered</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Line Items
                  </h3>
                  <button
                    type="button"
                    disabled={products.length === 0}
                    onClick={addPoLineItem}
                    className="focus-accent inline-flex items-center gap-1 text-xs font-medium disabled:opacity-40"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Line Item</span>
                  </button>
                </div>

                {products.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
                    Add at least one product in the Products &amp; Stock tab first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {poFormItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800"
                      >
                        <div className="col-span-12 sm:col-span-5">
                          <select
                            value={item.productId}
                            onChange={(e) => updatePoLineProduct(idx, e.target.value)}
                            className="focus-accent w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.sku} · {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onChange={(e) => updatePoLineField(idx, 'qty', e.target.value)}
                            aria-label="Line quantity"
                            className="focus-accent tabular-nums w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.unitCost}
                            onChange={(e) => updatePoLineField(idx, 'unitCost', e.target.value)}
                            aria-label="Unit cost"
                            className="focus-accent tabular-nums w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                        <div className="col-span-3 sm:col-span-2 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatCurrency(item.lineTotal, settings.currency)}
                        </div>
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setPoFormItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove line item"
                            className="focus-accent rounded p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
                <dl className="w-64 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <dt>Subtotal</dt>
                    <dd className="tabular-nums font-mono">
                      {formatCurrency(poSubtotal, settings.currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <dt>Tax ({settings.defaultTaxRate.toFixed(1)}%)</dt>
                    <dd className="tabular-nums font-mono">
                      {formatCurrency(poTaxAmount, settings.currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                    <dt>Total</dt>
                    <dd className="tabular-nums font-mono">
                      {formatCurrency(poTotal, settings.currency)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPoBuilderOpen(false)}
                className="focus-accent rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || poFormItems.length === 0}
                className="focus-accent rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                Save Purchase Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINTABLE PO PREVIEW MODAL */}
      <PrintablePoModal
        po={printablePo}
        supplier={printablePo ? supplierMap.get(printablePo.supplierId) : undefined}
        settings={settings}
        onClose={() => setPrintablePo(null)}
      />

      {/* DELETE CONFIRMATIONS */}
      <ConfirmModal
        open={Boolean(deleteProdTarget)}
        title={`Delete SKU ${deleteProdTarget?.sku ?? ''}?`}
        description={`This removes "${deleteProdTarget?.name ?? ''}" from local inventory. Historical sales and stock movements remain preserved.`}
        confirmLabel="Delete Product"
        destructive
        onCancel={() => setDeleteProdTarget(null)}
        onConfirm={() => {
          if (deleteProdTarget) {
            void deleteProduct(deleteProdTarget.id);
          }
          setDeleteProdTarget(null);
        }}
      />

      <ConfirmModal
        open={Boolean(deleteSupTarget)}
        title={`Delete supplier "${deleteSupTarget?.name ?? ''}"?`}
        description="Removes this supplier from the directory. Existing purchase orders keep their historical records."
        confirmLabel="Delete Supplier"
        destructive
        onCancel={() => setDeleteSupTarget(null)}
        onConfirm={() => {
          if (deleteSupTarget) {
            if (selectedSupplierId === deleteSupTarget.id) setSelectedSupplierId(null);
            void deleteSupplier(deleteSupTarget.id);
          }
          setDeleteSupTarget(null);
        }}
      />
    </div>
  );
};
