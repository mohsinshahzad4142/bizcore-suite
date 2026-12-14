import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CreditCard,
  Download,
  History,
  Landmark,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useBizCore } from '../../context/BizCoreContext';
import { PaymentMethod, Product, SaleItem, SaleRecord } from '../../types/bizcore';
import { downloadCsvFile } from '../../utils/csv';
import { formatCurrency, formatDateTimeByPreference } from '../../utils/formatting';
import { ReceiptModal } from './ReceiptModal';

type PosTab = 'register' | 'history';

const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string; icon: React.ReactNode }> = [
  { value: 'Cash', label: 'Cash', icon: <Banknote className="h-3.5 w-3.5" aria-hidden="true" /> },
  { value: 'Card', label: 'Card', icon: <CreditCard className="h-3.5 w-3.5" aria-hidden="true" /> },
  {
    value: 'Bank Transfer',
    label: 'Bank Transfer',
    icon: <Landmark className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    value: 'Mobile Wallet',
    label: 'Mobile Wallet',
    icon: <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />,
  },
];

interface CartLine {
  productId: string;
  qty: number;
}

export const PosView: React.FC = () => {
  const {
    settings,
    products,
    sales,
    moduleMeta,
    completePosSale,
    pushToast,
    isSaving,
  } = useBizCore();

  const [activeTab, setActiveTab] = useState<PosTab>('register');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cart, setCart] = useState<CartLine[]>([]);

  // Discount & Checkout state
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('0');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');

  // Receipt modal
  const [activeReceipt, setActiveReceipt] = useState<SaleRecord | null>(null);

  // Sales history filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyPaymentFilter, setHistoryPaymentFilter] = useState<'ALL' | PaymentMethod>('ALL');

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [products]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, categoryFilter, searchQuery]);

  const addToCart = (product: Product) => {
    const existing = cart.find((c) => c.productId === product.id);
    const nextQty = (existing?.qty ?? 0) + 1;

    if (!settings.allowNegativeStock && nextQty > product.stockQty) {
      pushToast({
        type: 'error',
        title: 'Insufficient Stock',
        description: `Only ${product.stockQty} ${product.unit} available for ${product.name}.`,
      });
      return;
    }

    setCart((prev) => {
      if (existing) {
        return prev.map((c) => (c.productId === product.id ? { ...c, qty: nextQty } : c));
      }
      return [...prev, { productId: product.id, qty: 1 }];
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      return;
    }

    const product = productMap.get(productId);
    if (product && !settings.allowNegativeStock && nextQty > product.stockQty) {
      pushToast({
        type: 'error',
        title: 'Stock Limit Reached',
        description: `Max available stock for ${product.name} is ${product.stockQty}.`,
      });
      return;
    }

    setCart((prev) => prev.map((c) => (c.productId === productId ? { ...c, qty: nextQty } : c)));
  };

  const cartDetails = useMemo(() => {
    const items: Array<SaleItem & { availableQty: number; unit: string; exceedsStock: boolean }> = [];
    for (const line of cart) {
      const prod = productMap.get(line.productId);
      if (!prod) continue;
      const lineTotal = Number((line.qty * prod.salePrice).toFixed(2));
      items.push({
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        qty: line.qty,
        unitPrice: prod.salePrice,
        lineTotal,
        availableQty: prod.stockQty,
        unit: prod.unit,
        exceedsStock: line.qty > prod.stockQty,
      });
    }
    return items;
  }, [cart, productMap]);

  const hasOversellWarning = cartDetails.some((item) => item.exceedsStock);

  const subtotal = useMemo(
    () => Number(cartDetails.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)),
    [cartDetails]
  );

  const discountAmount = useMemo(() => {
    const raw = Math.max(0, parseFloat(discountValue) || 0);
    const computed = discountType === 'percent' ? (subtotal * Math.min(100, raw)) / 100 : raw;
    return Number(Math.min(subtotal, computed).toFixed(2));
  }, [discountType, discountValue, subtotal]);

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = Number(((taxableBase * settings.defaultTaxRate) / 100).toFixed(2));
  const grandTotal = Number((taxableBase + taxAmount).toFixed(2));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartDetails.length === 0) return;

    const posMeta = moduleMeta.find((m) => m.moduleId === 'pos-billing');
    const prefix = posMeta?.recordPrefix || 'INV-';
    const invoiceNumber = `${prefix}${5001 + sales.length}`;

    const saleItems: SaleItem[] = cartDetails.map(
      ({ productId, sku, productName, qty, unitPrice, lineTotal }) => ({
        productId,
        sku,
        productName,
        qty,
        unitPrice,
        lineTotal,
      })
    );

    const createdSale = await completePosSale({
      invoiceNumber,
      customerName,
      customerPhone,
      items: saleItems,
      subtotal,
      discountAmount,
      taxAmount,
      totalAmount: grandTotal,
      paymentMethod,
    });

    if (createdSale) {
      setCart([]);
      setDiscountValue('0');
      setCustomerName('');
      setCustomerPhone('');
      setActiveReceipt(createdSale);
    }
  };

  // Daily Summary & Filtered Sales History
  const todayStats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const todaysSales = sales.filter((s) => s.createdAt.slice(0, 10) === todayStr);
    const todayRevenue = todaysSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const allRevenue = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    return {
      todayCount: todaysSales.length,
      todayRevenue,
      avgTicket: sales.length > 0 ? allRevenue / sales.length : 0,
      allRevenue,
    };
  }, [sales]);

  const filteredSales = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sales.filter((s) => {
      if (historyPaymentFilter !== 'ALL' && s.paymentMethod !== historyPaymentFilter) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [sales, historyPaymentFilter, historySearch]);

  const handleExportSalesCsv = () => {
    downloadCsvFile(
      `bizcore-sales-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Invoice #',
        'Timestamp',
        'Customer Name',
        'Customer Phone',
        'Items Count',
        'Subtotal',
        'Discount',
        'Tax',
        'Total',
        'Currency',
        'Payment Method',
      ],
      filteredSales.map((s) => [
        s.invoiceNumber,
        s.createdAt,
        s.customerName,
        s.customerPhone,
        s.items.reduce((acc, i) => acc + i.qty, 0),
        s.subtotal.toFixed(2),
        s.discountAmount.toFixed(2),
        s.taxAmount.toFixed(2),
        s.totalAmount.toFixed(2),
        settings.currency,
        s.paymentMethod,
      ])
    );
    pushToast({
      type: 'success',
      title: 'Sales CSV Exported',
      description: `Exported ${filteredSales.length} completed sale(s).`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            POS &amp; Billing Register
          </h1>
          <p className="tabular-nums mt-1 text-sm text-slate-600 dark:text-slate-400">
            Synced with live inventory · Tax {settings.defaultTaxRate.toFixed(1)}% · Stock Policy:{' '}
            {settings.allowNegativeStock ? 'Warn Only' : 'Strict Block'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`focus-accent flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'register'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Register &amp; Checkout</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`focus-accent flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sales History ({sales.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: REGISTER & CHECKOUT */}
      {activeTab === 'register' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Product Catalog */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-52">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Scan or search SKU / product name..."
                  aria-label="Search POS catalog"
                  className="focus-accent w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter catalog by category"
                className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {filteredCatalog.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredCatalog.map((prod) => {
                  const outOfStock = prod.stockQty <= 0;
                  const lowStock = prod.stockQty > 0 && prod.stockQty <= prod.reorderLevel;
                  const inCart = cart.find((c) => c.productId === prod.id);
                  const blocked = outOfStock && !settings.allowNegativeStock;

                  return (
                    <button
                      key={prod.id}
                      type="button"
                      disabled={blocked}
                      onClick={() => addToCart(prod)}
                      className={`focus-accent flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                        blocked
                          ? 'cursor-not-allowed border-slate-200 bg-slate-100/60 opacity-60 dark:border-slate-800 dark:bg-slate-900/40'
                          : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {prod.sku} · {prod.category}
                          </p>
                          <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                            {prod.name}
                          </p>
                        </div>
                        {inCart && (
                          <span
                            className="tabular-nums shrink-0 rounded-md px-2 py-0.5 font-mono text-xs font-semibold"
                            style={{
                              backgroundColor: 'var(--brand-accent-soft)',
                              color: 'var(--brand-accent)',
                            }}
                          >
                            {inCart.qty} in cart
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        <span className="tabular-nums font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatCurrency(prod.salePrice, settings.currency)}
                        </span>
                        <span
                          className={`tabular-nums text-xs font-medium ${
                            outOfStock
                              ? 'text-red-600 dark:text-red-400'
                              : lowStock
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {outOfStock
                            ? 'Out of stock (0)'
                            : `${prod.stockQty} ${prod.unit} in stock`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {products.length === 0 ? 'Inventory catalog is empty' : 'No matching products'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add products in Inventory &amp; PO Tracker or load demo data from Workspace
                  Actions.
                </p>
              </div>
            )}
          </section>

          {/* Right: Active Cart & Checkout */}
          <aside className="lg:col-span-5">
            <form
              onSubmit={handleCheckout}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Current Cart
                  </h2>
                </div>
                {cartDetails.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="focus-accent text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400"
                  >
                    Clear Cart
                  </button>
                )}
              </div>

              {hasOversellWarning && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    One or more items exceed available stockQty. Warn-Only policy is active, so
                    completing this sale will record negative stock.
                  </span>
                </div>
              )}

              {/* Cart Lines */}
              <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto">
                {cartDetails.length > 0 ? (
                  cartDetails.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5 dark:border-slate-800"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.productName}
                        </p>
                        <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {formatCurrency(item.unitPrice, settings.currency)} each
                          {item.exceedsStock && (
                            <span className="ml-1.5 font-medium text-amber-600 dark:text-amber-400">
                              (Avail: {item.availableQty})
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, item.qty - 1)}
                          aria-label={`Decrease ${item.productName} quantity`}
                          className="focus-accent flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) =>
                            updateCartQty(item.productId, parseInt(e.target.value, 10) || 1)
                          }
                          aria-label={`${item.productName} quantity`}
                          className="focus-accent tabular-nums w-11 rounded-md border border-slate-200 bg-white py-1 text-center font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, item.qty + 1)}
                          aria-label={`Increase ${item.productName} quantity`}
                          className="focus-accent flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="w-20 text-right">
                        <p className="tabular-nums font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrency(item.lineTotal, settings.currency)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, 0)}
                        aria-label={`Remove ${item.productName}`}
                        className="focus-accent rounded p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Click any product from the catalog to add it to the checkout cart.
                  </p>
                )}
              </div>

              {/* Customer & Discount */}
              <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer name (optional)"
                    aria-label="Customer name"
                    className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Customer phone (optional)"
                    aria-label="Customer phone"
                    className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                {/* Discount Controls */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Discount
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setDiscountType('flat')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                          discountType === 'flat'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-500'
                        }`}
                      >
                        Flat ({settings.currency})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('percent')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                          discountType === 'percent'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                            : 'text-slate-500'
                        }`}
                      >
                        Percent (%)
                      </button>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      aria-label="Discount value"
                      className="focus-accent tabular-nums w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Payment Method */}
                <div>
                  <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    Payment Method
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {PAYMENT_METHODS.map((pm) => {
                      const active = paymentMethod === pm.value;
                      return (
                        <button
                          key={pm.value}
                          type="button"
                          onClick={() => setPaymentMethod(pm.value)}
                          className={`focus-accent flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                          }`}
                        >
                          {pm.icon}
                          <span className="truncate">{pm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Totals */}
              <dl className="mt-4 space-y-1.5 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums font-mono">
                    {formatCurrency(subtotal, settings.currency)}
                  </dd>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <dt>Discount</dt>
                    <dd className="tabular-nums font-mono">
                      -{formatCurrency(discountAmount, settings.currency)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <dt>Tax ({settings.defaultTaxRate.toFixed(1)}%)</dt>
                  <dd className="tabular-nums font-mono">
                    {formatCurrency(taxAmount, settings.currency)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <dt>Grand Total</dt>
                  <dd className="tabular-nums font-mono">
                    {formatCurrency(grandTotal, settings.currency)}
                  </dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={isSaving || cartDetails.length === 0}
                className="focus-accent mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-contrast)',
                }}
              >
                <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Complete Sale &amp; Generate Receipt</span>
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* TAB 2: SALES HISTORY & DAILY SUMMARY */}
      {activeTab === 'history' && (
        <section className="space-y-6">
          {/* Daily Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Today&apos;s Sales
              </p>
              <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                {todayStats.todayCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Today&apos;s Revenue
              </p>
              <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(todayStats.todayRevenue, settings.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Average Ticket
              </p>
              <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(todayStats.avgTicket, settings.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                All-Time Revenue
              </p>
              <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(todayStats.allRevenue, settings.currency)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search invoice # or customer..."
                  aria-label="Search completed sales"
                  className="focus-accent w-60 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                value={historyPaymentFilter}
                onChange={(e) =>
                  setHistoryPaymentFilter(e.target.value as 'ALL' | PaymentMethod)
                }
                aria-label="Filter by payment method"
                className="focus-accent rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All Payment Methods</option>
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportSalesCsv}
              disabled={filteredSales.length === 0}
              className="focus-accent flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Sales CSV</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {filteredSales.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                      <th className="px-4 py-3">Invoice #</th>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredSales.map((sale) => (
                      <tr
                        key={sale.id}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {sale.invoiceNumber}
                        </td>
                        <td className="tabular-nums px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTimeByPreference(sale.createdAt, settings.dateFormat)}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
                          {sale.customerName}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {sale.paymentMethod}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatCurrency(sale.totalAmount, settings.currency)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(sale)}
                            className="focus-accent inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>View Receipt</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No completed sales yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Complete your first sale in Register &amp; Checkout to view receipts here.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* RECEIPT MODAL */}
      <ReceiptModal
        sale={activeReceipt}
        settings={settings}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
};
