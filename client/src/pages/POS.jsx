import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import Button from '../components/ui/Button';
import Card, { CardContent } from '../components/ui/Card';
import { Search, Plus, Minus, Trash2, ShoppingCart, Receipt, X, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency } from '../lib/currency';

const PAYMENT_METHODS_WALKIN = [
  { value: 'CASH', label: 'Cash', icon: '💵' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer', icon: '🏦' },
  { value: 'GCASH', label: 'GCash', icon: '📱' },
];

const PAYMENT_METHODS_CUSTOMER = [
  { value: 'CASH', label: 'Cash', icon: '💵' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer', icon: '🏦' },
  { value: 'GCASH', label: 'GCash', icon: '📱' },
  { value: 'CREDIT', label: 'Credit (Pay Later)', icon: '📝' },
  { value: 'PARTIAL', label: 'Split Payment', icon: '✂️' },
];

function getUnitOptions(product) {
  if (!product) return [];
  const options = [
    { unitName: product.baseUnit, sellPrice: product.sellPrice, factor: 1 },
  ];
  if (product.unitConversions && product.unitConversions.length > 0) {
    product.unitConversions.forEach((uc) => {
      options.push({ unitName: uc.unitName, sellPrice: uc.sellPrice, factor: uc.factor });
    });
  }
  return options;
}

function ProductCard({ product, cart, addToCart }) {
  const inCart = cart.find((c) => c.productId === product.id);
  const lowStock = product.stockQty <= (product.reorderLevel || 0);
  const outOfStock = product.stockQty <= 0;
  return (
    <button
      onClick={() => !outOfStock && addToCart(product)}
      disabled={outOfStock}
      className={`relative text-left p-3 rounded-xl border transition-all ${
        outOfStock
          ? 'bg-gray-50 border-gray-200 opacity-50 cursor-not-allowed'
          : inCart
          ? 'bg-[var(--color-primary-light)] border-[var(--color-primary-200)] shadow-sm ring-1 ring-[var(--color-primary-200)]'
          : 'bg-white border-gray-200 hover:border-[var(--color-primary-200)] hover:shadow-md active:scale-[0.98]'
      }`}
    >
      {inCart && (
        <span className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-[var(--color-primary)] text-white text-xs font-bold rounded-full flex items-center justify-center shadow">
          {inCart.qty}
        </span>
      )}
      <p className="text-sm font-semibold text-gray-900 leading-tight line-clamp-2">{product.name}</p>
      <p className="text-[11px] text-gray-400 mt-1">{product.sku}</p>
      <div className="flex items-end justify-between mt-2">
        <p className="text-base font-bold text-[var(--color-primary)]">{formatCurrency(product.sellPrice)}</p>
        <p className={`text-[11px] font-medium ${outOfStock ? 'text-red-500' : lowStock ? 'text-amber-500' : 'text-green-600'}`}>
          {outOfStock ? 'Out of stock' : `${product.stockQty} ${product.baseUnit}`}
        </p>
      </div>
    </button>
  );
}

export default function POS() {
  const queryClient = useQueryClient();
  const searchRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [cart, setCart] = useState([]);
  const [discountType, setDiscountType] = useState('amount');
  const [discountValue, setDiscountValue] = useState(0);
  const [showDiscount, setShowDiscount] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountTendered, setAmountTendered] = useState('');
  const [paymentLines, setPaymentLines] = useState([]);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [showPayment, setShowPayment] = useState(false);

  useEffect(() => { searchRef.current?.focus(); }, []);

  // ── Queries ──
  const { data: categoriesData } = useQuery({
    queryKey: ['pos-categories'],
    queryFn: () => api.get('/categories').then((r) => r.data),
  });
  const categories = Array.isArray(categoriesData) ? categoriesData : (categoriesData?.data || []);

  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['pos-products', searchTerm, selectedCategory],
    queryFn: () =>
      api.get('/products', {
        params: {
          search: searchTerm || undefined,
          categoryId: !searchTerm && selectedCategory ? selectedCategory : undefined,
          active: true,
          limit: 200,
        },
      }).then((r) => r.data),
    keepPreviousData: true,
  });
  const products = productsData?.data || (Array.isArray(productsData) ? productsData : []);

  // Group products by category for "All" view
  const groupedProducts = !searchTerm && !selectedCategory
    ? (() => {
        const groups = categories.map((cat) => ({
          category: cat,
          products: products.filter((p) => p.categoryId === cat.id),
        })).filter((g) => g.products.length > 0);
        const uncategorized = products.filter((p) => !p.categoryId);
        if (uncategorized.length > 0) {
          groups.push({ category: { id: 0, name: 'Other' }, products: uncategorized });
        }
        return groups;
      })()
    : null;

  const { data: customersData } = useQuery({
    queryKey: ['pos-customers', customerSearch],
    queryFn: () => api.get('/customers', { params: { search: customerSearch, limit: 10 } }).then((r) => r.data),
    enabled: customerSearch.length >= 2,
  });
  const customers = customersData?.data || customersData || [];

  // ── Sale Mutation ──
  const saleMutation = useMutation({
    mutationFn: (payload) => api.post('/sales', payload).then((r) => r.data),
    onSuccess: (data) => {
      toast.success(
        <div>
          <p className="font-semibold">Sale Completed!</p>
          <p className="text-sm opacity-90">Invoice: {data.invoiceNo}</p>
        </div>,
        { duration: 5000 }
      );
      clearAll();
      setShowPayment(false);
      queryClient.invalidateQueries({ queryKey: ['pos-products'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to complete sale.');
    },
  });

  // ── Cart Helpers ──
  function addToCart(product) {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id && item.unitName === product.baseUnit);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id && item.unitName === product.baseUnit
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [...prev, {
        productId: product.id,
        product,
        unitName: product.baseUnit,
        qty: 1,
        unitPrice: product.sellPrice,
        discount: 0,
        unitConversions: getUnitOptions(product),
      }];
    });
  }

  function updateCartItem(index, updates) {
    setCart((prev) => prev.map((item, i) => (i === index ? { ...item, ...updates } : item)));
  }

  function removeFromCart(index) {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }

  function handleUnitChange(index, unitName) {
    const item = cart[index];
    const uc = item.unitConversions.find((u) => u.unitName === unitName);
    if (uc) updateCartItem(index, { unitName, unitPrice: uc.sellPrice });
  }

  function handleQtyChange(index, newQty) {
    updateCartItem(index, { qty: Math.max(1, Number(newQty) || 1) });
  }

  function clearAll() {
    setCart([]);
    setDiscountType('amount');
    setDiscountValue(0);
    setShowDiscount(false);
    setSelectedCustomer(null);
    setCustomerSearch('');
    setPaymentMethod('CASH');
    setAmountTendered('');
    setPaymentLines([]);
    setNotes('');
    setShowNotes(false);
    setSearchTerm('');
    setSelectedCategory(null);
    searchRef.current?.focus();
  }

  // ── Calculations ──
  const subtotal = cart.reduce((sum, item) => sum + (item.qty * item.unitPrice - (item.discount || 0)), 0);
  const overallDiscount = discountType === 'percent' ? subtotal * (Number(discountValue) / 100) : Number(discountValue) || 0;
  const totalAmount = Math.max(0, subtotal - overallDiscount);
  const totalTendered = paymentMethod === 'PARTIAL'
    ? paymentLines.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    : Number(amountTendered) || 0;
  const change = totalTendered > totalAmount ? totalTendered - totalAmount : 0;

  // Quick amount suggestions for cash
  const quickAmounts = totalAmount > 0 ? [
    Math.ceil(totalAmount),
    Math.ceil(totalAmount / 5) * 5,
    Math.ceil(totalAmount / 10) * 10,
    Math.ceil(totalAmount / 20) * 20,
    Math.ceil(totalAmount / 50) * 50,
    Math.ceil(totalAmount / 100) * 100,
  ].filter((v, i, arr) => v >= totalAmount && arr.indexOf(v) === i).slice(0, 4) : [];

  // ── Partial payment helpers ──
  function addPaymentLine() {
    setPaymentLines((prev) => [...prev, { method: 'CASH', amount: '', referenceNo: '' }]);
  }
  function updatePaymentLine(index, updates) {
    setPaymentLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...updates } : line)));
  }
  function removePaymentLine(index) {
    setPaymentLines((prev) => prev.filter((_, i) => i !== index));
  }

  // ── Submit Sale ──
  function handleCompleteSale() {
    if (cart.length === 0) { toast.error('Cart is empty.'); return; }
    if (!selectedCustomer && (paymentMethod === 'CREDIT' || paymentMethod === 'PARTIAL')) {
      toast.error('Please select a customer for credit or partial payment.');
      return;
    }

    let payments;
    if (paymentMethod === 'PARTIAL') {
      if (paymentLines.length === 0) { toast.error('Add at least one payment line.'); return; }
      if (paymentLines.find((p) => !p.amount || Number(p.amount) <= 0)) {
        toast.error('All payment lines must have a valid amount.'); return;
      }
      payments = paymentLines.map((p) => ({ method: p.method, amount: Number(p.amount), referenceNo: p.referenceNo || null }));
    } else if (paymentMethod === 'CREDIT') {
      payments = [{ method: 'CREDIT', amount: 0, referenceNo: null }];
    } else {
      if (!selectedCustomer && totalTendered < totalAmount) {
        toast.error('Amount tendered is less than the total.'); return;
      }
      payments = [{ method: paymentMethod, amount: Number(amountTendered) || 0, referenceNo: null }];
    }

    const paidTotal = payments.reduce((s, p) => s + p.amount, 0);
    saleMutation.mutate({
      customerId: selectedCustomer?.id || null,
      items: cart.map((item) => ({ productId: item.productId, unitName: item.unitName, qty: item.qty, unitPrice: item.unitPrice, discount: item.discount || 0 })),
      discountAmount: discountType === 'amount' ? Number(discountValue) || 0 : 0,
      discountPercent: discountType === 'percent' ? Number(discountValue) || 0 : 0,
      payments,
      status: paidTotal >= totalAmount ? 'COMPLETED' : 'INVOICE',
      notes: notes || null,
    });
  }

  // ── Cart item count ──
  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="h-[calc(100vh-4rem-2rem)] lg:h-[calc(100vh-4rem-3rem)] flex flex-col lg:flex-row gap-3 -m-4 lg:-m-6 p-3 lg:p-4 bg-gray-50">
      {/* ════════════════════ LEFT: Product Browser ════════════════════ */}
      <div className="w-full lg:w-[45%] xl:w-[40%] flex flex-col gap-2 min-h-0">
        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            ref={searchRef}
            type="text"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); if (e.target.value) setSelectedCategory(null); }}
            placeholder="Search product name, SKU, or barcode..."
            className="w-full pl-11 pr-10 py-3 bg-white border border-gray-200 rounded-xl text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)]"
          />
          {searchTerm && (
            <button
              onClick={() => { setSearchTerm(''); searchRef.current?.focus(); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-gray-200 text-gray-500 hover:bg-gray-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category pills */}
        {!searchTerm && categories.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 flex-shrink-0 scrollbar-thin">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap transition-all ${
                !selectedCategory
                  ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-[var(--color-primary-200)] hover:text-[var(--color-primary)]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-sm'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-[var(--color-primary-200)] hover:text-[var(--color-primary)]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {productsLoading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-1">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />
              ))}
            </div>
          )}

          {!productsLoading && products.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <Search className="w-12 h-12 mb-2 opacity-30" />
              <p className="text-sm">No products found</p>
            </div>
          )}

          {/* Grouped by category (All view, no search) */}
          {!productsLoading && groupedProducts && groupedProducts.length > 0 && (
            <div className="space-y-4 p-1">
              {groupedProducts.map((group) => (
                <div key={group.category.id}>
                  <div className="sticky top-0 z-[1] bg-gray-50/95 backdrop-blur-sm px-1 py-1.5 mb-1.5">
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      {group.category.name}
                      <span className="ml-1.5 text-gray-400 font-normal normal-case">({group.products.length})</span>
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {group.products.map((product) => (
                      <ProductCard key={product.id} product={product} cart={cart} addToCart={addToCart} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Flat grid (search or filtered by category) */}
          {!productsLoading && !groupedProducts && products.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-1">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} cart={cart} addToCart={addToCart} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ════════════════════ RIGHT: Cart ════════════════════ */}
      <div className="w-full lg:w-[55%] xl:w-[60%] flex flex-col min-h-0">
        <div className="flex-1 flex flex-col min-h-0 bg-white rounded-xl border border-gray-200 shadow-sm">
          {/* Cart header */}
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-[var(--color-primary)]" />
              <h2 className="text-base font-semibold text-gray-900">Cart</h2>
              {cartItemCount > 0 && (
                <span className="text-xs bg-[var(--color-primary)] text-white px-2 py-0.5 rounded-full font-medium">
                  {cartItemCount}
                </span>
              )}
            </div>
            {cart.length > 0 && (
              <button onClick={clearAll} className="text-xs text-red-500 hover:text-red-700 font-medium">
                Clear All
              </button>
            )}
          </div>

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 py-12">
                <ShoppingCart className="w-16 h-16 mb-3 opacity-20" />
                <p className="text-sm font-medium">Cart is empty</p>
                <p className="text-xs mt-1 opacity-75">Click a product to add it here</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {cart.map((item, index) => {
                  const lineTotal = item.qty * item.unitPrice - (item.discount || 0);
                  const hasMultipleUnits = item.unitConversions.length > 1;
                  return (
                    <div key={`${item.productId}-${index}`} className="px-4 py-3 hover:bg-gray-50/50 transition-colors">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{item.product.name}</p>
                          <p className="text-[11px] text-gray-400">{item.product.sku}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <p className="text-sm font-bold text-gray-900">{formatCurrency(lineTotal)}</p>
                          <button
                            onClick={() => removeFromCart(index)}
                            className="w-6 h-6 flex items-center justify-center rounded text-red-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {hasMultipleUnits && (
                          <select
                            value={item.unitName}
                            onChange={(e) => handleUnitChange(index, e.target.value)}
                            className="px-2 py-1 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                          >
                            {item.unitConversions.map((uc) => (
                              <option key={uc.unitName} value={uc.unitName}>{uc.unitName}</option>
                            ))}
                          </select>
                        )}
                        {!hasMultipleUnits && (
                          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-lg">{item.unitName}</span>
                        )}
                        <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                          <button onClick={() => handleQtyChange(index, item.qty - 1)} className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 active:bg-gray-200">
                            <Minus className="w-3 h-3" />
                          </button>
                          <input type="number" value={item.qty} onChange={(e) => handleQtyChange(index, e.target.value)} className="w-12 h-8 text-center text-sm font-medium border-x border-gray-200 focus:outline-none focus:bg-[var(--color-primary-light)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" min="1" />
                          <button onClick={() => handleQtyChange(index, item.qty + 1)} className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-100 active:bg-gray-200">
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-gray-400">@</span>
                          <input type="number" value={item.unitPrice} onChange={(e) => updateCartItem(index, { unitPrice: Number(e.target.value) || 0 })} className="w-20 text-right text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" min="0" step="0.01" />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-gray-400">-</span>
                          <input type="number" value={item.discount || ''} onChange={(e) => updateCartItem(index, { discount: Number(e.target.value) || 0 })} placeholder="0" className="w-16 text-right text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" min="0" step="0.01" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Cart Footer: Totals + Process Payment button ── */}
          {cart.length > 0 && (
            <div className="border-t border-gray-200 flex-shrink-0 px-4 py-3 bg-gray-50/80">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-xs text-gray-500">{cartItemCount} item{cartItemCount !== 1 ? 's' : ''}</p>
                  {overallDiscount > 0 && (
                    <p className="text-xs text-red-500">Discount: -{formatCurrency(overallDiscount)}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400">Total</p>
                  <p className="text-xl font-bold text-[var(--color-primary)]">{formatCurrency(totalAmount)}</p>
                </div>
              </div>

              {/* Discount toggle (inline) */}
              {!showDiscount ? (
                <button onClick={() => setShowDiscount(true)} className="text-xs text-[var(--color-primary)] hover:text-[var(--color-primary-dark)] font-medium mb-2">
                  + Add Discount
                </button>
              ) : (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-gray-500">Discount</span>
                  <div className="flex items-center gap-1 ml-auto">
                    <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="px-1.5 py-1 text-xs border border-gray-200 rounded-md bg-white">
                      <option value="amount">$</option>
                      <option value="percent">%</option>
                    </select>
                    <input type="number" value={discountValue || ''} onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" className="w-20 text-right text-xs border border-gray-200 rounded-md px-2 py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" min="0" step="0.01" />
                    <button onClick={() => { setShowDiscount(false); setDiscountValue(0); }} className="text-gray-400 hover:text-gray-600 ml-1">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <button
                onClick={() => setShowPayment(true)}
                className="w-full py-3 rounded-xl text-sm font-semibold bg-green-600 text-white hover:bg-green-700 active:bg-green-800 shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Receipt className="w-5 h-5" />
                Process Payment - {formatCurrency(totalAmount)}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ════════════════════ Payment Modal ════════════════════ */}
      {showPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowPayment(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">Payment</h2>
              <button onClick={() => setShowPayment(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-4">
              {/* Order summary */}
              <div className="bg-gray-50 rounded-xl p-3 space-y-1">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>{cartItemCount} item{cartItemCount !== 1 ? 's' : ''}</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                {overallDiscount > 0 && (
                  <div className="flex justify-between text-sm text-red-500">
                    <span>Discount</span>
                    <span>-{formatCurrency(overallDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-gray-200">
                  <span className="text-base font-semibold text-gray-900">Total</span>
                  <span className="text-2xl font-bold text-[var(--color-primary)]">{formatCurrency(totalAmount)}</span>
                </div>
              </div>

              {/* Customer */}
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1.5">Customer</p>
                {selectedCustomer ? (
                  <div className="flex items-center justify-between bg-[var(--color-primary-light)] border border-[var(--color-primary-200)] rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-[var(--color-primary)]" />
                      <div>
                        <p className="text-sm font-medium text-[var(--color-primary-dark)]">{selectedCustomer.name}</p>
                        {selectedCustomer.phone && <p className="text-[11px] text-[var(--color-primary)]">{selectedCustomer.phone}</p>}
                      </div>
                      {selectedCustomer.balanceDue > 0 && (
                        <span className="text-[11px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium ml-2">
                          Owes {formatCurrency(selectedCustomer.balanceDue)}
                        </span>
                      )}
                    </div>
                    <button onClick={() => { setSelectedCustomer(null); setCustomerSearch(''); if (paymentMethod === 'CREDIT' || paymentMethod === 'PARTIAL') { setPaymentMethod('CASH'); setPaymentLines([]); } }} className="text-[var(--color-primary-400)] hover:text-[var(--color-primary)]">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => { setCustomerSearch(e.target.value); setShowCustomerDropdown(true); }}
                      onFocus={() => setShowCustomerDropdown(true)}
                      onBlur={() => setTimeout(() => setShowCustomerDropdown(false), 200)}
                      placeholder="Walk-in customer (tap to search)"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                    />
                    {showCustomerDropdown && customers.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                        {customers.map((customer) => (
                          <button
                            key={customer.id}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--color-primary-light)] transition-colors"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => { setSelectedCustomer(customer); setCustomerSearch(''); setShowCustomerDropdown(false); }}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium text-gray-900">{customer.name}</p>
                                {customer.phone && <p className="text-xs text-gray-500">{customer.phone}</p>}
                              </div>
                              {customer.balanceDue > 0 && (
                                <span className="text-[11px] text-amber-600 font-medium">Owes {formatCurrency(customer.balanceDue)}</span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Payment method pills */}
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1.5">Payment Method</p>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedCustomer ? PAYMENT_METHODS_CUSTOMER : PAYMENT_METHODS_WALKIN).map((pm) => (
                    <button
                      key={pm.value}
                      onClick={() => { setPaymentMethod(pm.value); if (pm.value === 'PARTIAL' && paymentLines.length === 0) setPaymentLines([{ method: 'CASH', amount: '', referenceNo: '' }]); }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                        paymentMethod === pm.value
                          ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)] shadow-sm'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-[var(--color-primary-200)]'
                      }`}
                    >
                      {pm.icon} {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount tendered */}
              {paymentMethod !== 'PARTIAL' && paymentMethod !== 'CREDIT' && (
                <div>
                  <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1.5">Amount Tendered</p>
                  <input
                    type="number"
                    value={amountTendered}
                    onChange={(e) => setAmountTendered(e.target.value)}
                    placeholder="0.00"
                    className="w-full text-right text-lg font-semibold border border-gray-200 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    min="0" step="0.01"
                    autoFocus
                  />
                  {quickAmounts.length > 0 && paymentMethod === 'CASH' && (
                    <div className="flex gap-1.5 mt-2">
                      {quickAmounts.map((amt) => (
                        <button
                          key={amt}
                          onClick={() => setAmountTendered(String(amt))}
                          className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                            Number(amountTendered) === amt
                              ? 'bg-[var(--color-primary-light)] border-[var(--color-primary-200)] text-[var(--color-primary-dark)]'
                              : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-[var(--color-primary-200)]'
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* PARTIAL payment lines */}
              {paymentMethod === 'PARTIAL' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Payment Lines</p>
                    <button onClick={addPaymentLine} className="text-xs text-[var(--color-primary)] hover:text-[var(--color-primary-dark)] font-medium flex items-center gap-0.5">
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>
                  {paymentLines.map((line, i) => (
                    <div key={i} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                      <select value={line.method} onChange={(e) => updatePaymentLine(i, { method: e.target.value })} className="flex-1 px-2 py-1.5 text-xs border border-gray-200 rounded-md bg-white">
                        <option value="CASH">Cash</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="GCASH">GCash</option>
                        <option value="CREDIT">Credit</option>
                      </select>
                      <input type="number" value={line.amount} onChange={(e) => updatePaymentLine(i, { amount: e.target.value })} placeholder="Amount" className="w-24 text-right text-xs border border-gray-200 rounded-md px-2 py-1.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" min="0" step="0.01" />
                      <input type="text" value={line.referenceNo} onChange={(e) => updatePaymentLine(i, { referenceNo: e.target.value })} placeholder="Ref #" className="w-20 text-xs border border-gray-200 rounded-md px-2 py-1.5" />
                      <button onClick={() => removePaymentLine(i)} className="text-red-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                  {paymentLines.length > 0 && (
                    <div className="text-right text-xs text-gray-500">
                      Tendered: <span className="font-semibold text-gray-900">{formatCurrency(totalTendered)}</span>
                      {totalTendered < totalAmount && <span className="text-amber-600 ml-2">(Remaining: {formatCurrency(totalAmount - totalTendered)})</span>}
                    </div>
                  )}
                </div>
              )}

              {/* Change display */}
              {paymentMethod !== 'CREDIT' && totalTendered > 0 && change > 0 && (
                <div className="flex justify-between items-center bg-green-50 border border-green-200 rounded-lg px-4 py-2.5">
                  <span className="text-sm font-medium text-green-800">Change</span>
                  <span className="text-xl font-bold text-green-700">{formatCurrency(change)}</span>
                </div>
              )}

              {/* Balance due */}
              {selectedCustomer && paymentMethod !== 'CREDIT' && paymentMethod !== 'PARTIAL' && totalTendered > 0 && totalTendered < totalAmount && (
                <div className="flex justify-between items-center bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
                  <span className="text-sm font-medium text-amber-800">Balance Due</span>
                  <span className="text-lg font-bold text-amber-700">{formatCurrency(totalAmount - totalTendered)}</span>
                </div>
              )}

              {/* Credit info */}
              {paymentMethod === 'CREDIT' && (
                <div className="flex justify-between items-center bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
                  <span className="text-sm font-medium text-amber-800">Charge to {selectedCustomer?.name}</span>
                  <span className="text-lg font-bold text-amber-700">{formatCurrency(totalAmount)}</span>
                </div>
              )}

              {/* Notes */}
              {!showNotes ? (
                <button onClick={() => setShowNotes(true)} className="text-xs text-gray-400 hover:text-gray-600">+ Add note</button>
              ) : (
                <div className="flex items-center gap-2">
                  <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sale notes..." className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]" />
                  <button onClick={() => { setShowNotes(false); setNotes(''); }} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
                </div>
              )}
            </div>

            {/* Complete Sale button */}
            <div className="px-5 pb-5 pt-2">
              <button
                onClick={handleCompleteSale}
                disabled={
                  cart.length === 0 || saleMutation.isPending ||
                  (!selectedCustomer && paymentMethod !== 'CREDIT' && paymentMethod !== 'PARTIAL' && totalTendered < totalAmount) ||
                  (paymentMethod === 'PARTIAL' && paymentLines.length === 0)
                }
                className={`w-full py-3.5 rounded-xl text-base font-semibold transition-all flex items-center justify-center gap-2 ${
                  saleMutation.isPending
                    ? 'bg-gray-300 text-gray-500 cursor-wait'
                    : 'bg-green-600 text-white hover:bg-green-700 active:bg-green-800 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed shadow-sm hover:shadow-md'
                }`}
              >
                {saleMutation.isPending ? (
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Receipt className="w-5 h-5" />
                )}
                {saleMutation.isPending
                  ? 'Processing...'
                  : paymentMethod === 'CREDIT'
                  ? `Charge ${formatCurrency(totalAmount)}`
                  : `Complete Sale - ${formatCurrency(totalAmount)}`
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
