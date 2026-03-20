import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { Table, Thead, Th, Td, Tr } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import { Package, Plus, AlertTriangle, ArrowDownCircle, ArrowUpCircle, History } from 'lucide-react';
import toast from 'react-hot-toast';

const TABS = ['Stock Levels', 'Receive Stock', 'Adjustments'];

const ADJUSTMENT_REASONS = [
  { value: 'DAMAGE', label: 'Damage' },
  { value: 'CORRECTION', label: 'Correction' },
  { value: 'SHRINKAGE', label: 'Shrinkage' },
  { value: 'RETURN', label: 'Return' },
  { value: 'OTHER', label: 'Other' },
];

function getStockStatus(qty, reorderLevel) {
  if (qty === 0) return { label: 'Out of Stock', color: 'red' };
  if (qty <= reorderLevel) return { label: 'Low Stock', color: 'yellow' };
  return { label: 'In Stock', color: 'green' };
}

// Searchable product select component
function ProductSearch({ products, value, onChange, label }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  const filtered = (products || []).filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const selected = products?.find((p) => p.id === value);

  return (
    <div className="space-y-1 relative">
      {label && <label className="block text-sm font-medium text-gray-700">{label}</label>}
      <div
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm cursor-pointer bg-white focus-within:ring-2 focus-within:ring-[var(--color-primary)] focus-within:border-[var(--color-primary)]"
        onClick={() => setOpen(true)}
      >
        {selected ? (
          <span>{selected.name} ({selected.sku})</span>
        ) : (
          <span className="text-gray-400">Select a product...</span>
        )}
      </div>
      {open && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-hidden">
          <div className="p-2 border-b border-gray-100">
            <input
              autoFocus
              type="text"
              placeholder="Search products..."
              className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-sm text-gray-500">No products found</div>
            ) : (
              filtered.map((p) => (
                <div
                  key={p.id}
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-[var(--color-primary-light)] ${
                    value === p.id ? 'bg-[var(--color-primary-light)] text-[var(--color-primary-dark)]' : 'text-gray-700'
                  }`}
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                    setSearch('');
                  }}
                >
                  <span className="font-medium">{p.name}</span>
                  <span className="text-gray-400 ml-2">{p.sku}</span>
                  <span className="text-gray-400 ml-2">Stock: {p.stockQty} {p.baseUnit}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      {open && <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />}
    </div>
  );
}

// Tab 1: Stock Levels
function StockLevels() {
  const [showLowStock, setShowLowStock] = useState(false);
  const [movementModal, setMovementModal] = useState(null);

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['inventory-products', showLowStock ? 'low-stock' : 'all'],
    queryFn: () =>
      showLowStock
        ? api.get('/inventory/low-stock').then((r) => r.data)
        : api.get('/products', { params: { limit: 100 } }).then((r) => r.data),
  });

  const { data: movements, isLoading: movementsLoading } = useQuery({
    queryKey: ['inventory-movements', movementModal],
    queryFn: () =>
      api.get(`/inventory/movements/${movementModal}`).then((r) => r.data),
    enabled: !!movementModal,
  });

  const products = productsData?.data || (Array.isArray(productsData) ? productsData : []);
  const movementList = movements?.movements || (Array.isArray(movements) ? movements : []);

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Package className="w-5 h-5" />
          Stock Levels
        </h2>
        <Button
          variant={showLowStock ? 'danger' : 'secondary'}
          size="sm"
          onClick={() => setShowLowStock(!showLowStock)}
        >
          <AlertTriangle className="w-4 h-4" />
          {showLowStock ? 'Show All' : 'Low Stock Only'}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-gray-500">
          <svg className="animate-spin w-5 h-5 mr-2" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Loading stock data...
        </div>
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Product Name</Th>
                <Th>SKU</Th>
                <Th>Base Unit</Th>
                <Th>Current Stock</Th>
                <Th>Reorder Level</Th>
                <Th>Status</Th>
              </tr>
            </Thead>
            <tbody>
              {products.length === 0 ? (
                <Tr>
                  <Td className="text-center text-gray-500" colSpan={6}>
                    No products found
                  </Td>
                </Tr>
              ) : (
                products.map((product) => {
                  const status = getStockStatus(product.stockQty || 0, product.reorderLevel || 0);
                  return (
                    <Tr
                      key={product.id}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => setMovementModal(product.id)}
                    >
                      <Td>
                        <span className="font-medium text-gray-900">{product.name}</span>
                      </Td>
                      <Td>{product.sku}</Td>
                      <Td>{product.baseUnit}</Td>
                      <Td>
                        <span className={`font-semibold ${product.stockQty <= (product.reorderLevel || 0) ? 'text-red-600' : ''}`}>
                          {product.stockQty || 0}
                        </span>
                      </Td>
                      <Td>{product.reorderLevel || 0}</Td>
                      <Td>
                        <Badge color={status.color}>{status.label}</Badge>
                      </Td>
                    </Tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal
        open={!!movementModal}
        onClose={() => setMovementModal(null)}
        title="Stock Movement History"
        size="lg"
      >
        {movementsLoading ? (
          <div className="flex items-center justify-center py-8 text-gray-500">
            <svg className="animate-spin w-5 h-5 mr-2" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Loading movements...
          </div>
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Date</Th>
                <Th>Type</Th>
                <Th>Quantity</Th>
                <Th>Reference</Th>
                <Th>Notes</Th>
              </tr>
            </Thead>
            <tbody>
              {movementList.length === 0 ? (
                <Tr>
                  <Td className="text-center text-gray-500" colSpan={5}>
                    No movements found
                  </Td>
                </Tr>
              ) : (
                movementList.map((m, i) => (
                  <Tr key={m.id || i}>
                    <Td>{new Date(m.date || m.createdAt || m.receivedAt).toLocaleDateString()}</Td>
                    <Td>
                      <Badge color={m.type === 'RECEIVE' ? 'green' : m.qty > 0 || m.qtyChange > 0 ? 'blue' : 'red'}>
                        {m.type || (m.qtyChange > 0 ? 'ADJUSTMENT (+)' : 'ADJUSTMENT (-)')}
                      </Badge>
                    </Td>
                    <Td>
                      <span className={`font-semibold ${(m.qty || m.qtyChange || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {(m.qty || m.qtyChange || 0) > 0 ? '+' : ''}{m.qty || m.qtyChange || 0}
                      </span>
                    </Td>
                    <Td>{m.reference || m.batchRef || m.reason || '-'}</Td>
                    <Td>{m.notes || '-'}</Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        )}
      </Modal>
    </>
  );
}

// Tab 2: Receive Stock
function ReceiveStock() {
  const queryClient = useQueryClient();
  const [selectedProduct, setSelectedProduct] = useState('');
  const [qtyReceived, setQtyReceived] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [batchReference, setBatchReference] = useState('');

  const { data: productsData } = useQuery({
    queryKey: ['inventory-products', 'all'],
    queryFn: () => api.get('/products', { params: { limit: 100 } }).then((r) => r.data),
  });

  const products = productsData?.data || (Array.isArray(productsData) ? productsData : []);
  const selected = products.find((p) => p.id === selectedProduct);

  const receiveMutation = useMutation({
    mutationFn: (data) => api.post('/inventory/receive', data),
    onSuccess: () => {
      toast.success('Stock received successfully');
      queryClient.invalidateQueries({ queryKey: ['inventory-products'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
      setSelectedProduct('');
      setQtyReceived('');
      setUnitCost('');
      setBatchReference('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to receive stock');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedProduct || !qtyReceived || !unitCost) {
      toast.error('Please fill in all required fields');
      return;
    }
    receiveMutation.mutate({
      productId: selectedProduct,
      qtyReceived: Number(qtyReceived),
      unitCost: Number(unitCost),
      batchRef: batchReference || undefined,
    });
  };

  return (
    <>
      <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
        <ArrowDownCircle className="w-5 h-5" />
        Receive Stock
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <h3 className="font-medium">Receive New Stock</h3>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <ProductSearch
                label="Product *"
                products={products}
                value={selectedProduct}
                onChange={setSelectedProduct}
              />

              {selected && (
                <div className="flex gap-4 p-3 bg-[var(--color-primary-light)] rounded-lg text-sm">
                  <span className="text-gray-600">
                    Current Stock: <span className="font-semibold text-gray-900">{selected.stockQty || 0}</span>
                  </span>
                  <span className="text-gray-600">
                    Base Unit: <span className="font-semibold text-gray-900">{selected.baseUnit}</span>
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Quantity Received *"
                  type="number"
                  min="1"
                  step="0.01"
                  value={qtyReceived}
                  onChange={(e) => setQtyReceived(e.target.value)}
                  placeholder="Enter quantity"
                />
                <Input
                  label="Unit Cost *"
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <Input
                label="Batch Reference (Optional)"
                value={batchReference}
                onChange={(e) => setBatchReference(e.target.value)}
                placeholder="e.g. PO-2026-0042"
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" loading={receiveMutation.isPending}>
                  <Plus className="w-4 h-4" />
                  Receive Stock
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="font-medium">Quick Info</h3>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-gray-600">
            <div className="flex items-start gap-2">
              <ArrowDownCircle className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
              <p>Use this form to record incoming stock from suppliers.</p>
            </div>
            <div className="flex items-start gap-2">
              <Package className="w-4 h-4 mt-0.5 text-[var(--color-primary)] shrink-0" />
              <p>Current stock will be updated automatically upon submission.</p>
            </div>
            <div className="flex items-start gap-2">
              <History className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
              <p>All receipts are logged in the movement history.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

// Tab 3: Adjustments
function Adjustments() {
  const queryClient = useQueryClient();
  const [selectedProduct, setSelectedProduct] = useState('');
  const [qtyChange, setQtyChange] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const { data: productsData } = useQuery({
    queryKey: ['inventory-products', 'all'],
    queryFn: () => api.get('/products', { params: { limit: 100 } }).then((r) => r.data),
  });

  const products = productsData?.data || (Array.isArray(productsData) ? productsData : []);
  const selected = products.find((p) => p.id === selectedProduct);

  const adjustMutation = useMutation({
    mutationFn: (data) => api.post('/inventory/adjust', data),
    onSuccess: () => {
      toast.success('Stock adjustment recorded');
      queryClient.invalidateQueries({ queryKey: ['inventory-products'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
      setSelectedProduct('');
      setQtyChange('');
      setReason('');
      setNotes('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to adjust stock');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedProduct || !qtyChange || !reason) {
      toast.error('Please fill in all required fields');
      return;
    }
    adjustMutation.mutate({
      productId: selectedProduct,
      qtyChange: Number(qtyChange),
      reason,
      notes: notes || undefined,
    });
  };

  return (
    <>
      <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
        <ArrowUpCircle className="w-5 h-5" />
        Stock Adjustments
      </h2>

      <Card className="mb-6">
        <CardHeader>
          <h3 className="font-medium">New Adjustment</h3>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ProductSearch
                label="Product *"
                products={products}
                value={selectedProduct}
                onChange={setSelectedProduct}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Quantity Change *"
                  type="number"
                  value={qtyChange}
                  onChange={(e) => setQtyChange(e.target.value)}
                  placeholder="e.g. -5 or 10"
                />
                <Select
                  label="Reason *"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                >
                  <option value="">Select reason...</option>
                  {ADJUSTMENT_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {selected && (
              <div className="p-3 bg-[var(--color-primary-light)] rounded-lg text-sm text-gray-600">
                Current Stock: <span className="font-semibold text-gray-900">{selected.stockQty || 0} {selected.baseUnit}</span>
                {qtyChange && (
                  <span className="ml-4">
                    After Adjustment:{' '}
                    <span className={`font-semibold ${(selected.stockQty || 0) + Number(qtyChange) < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                      {(selected.stockQty || 0) + Number(qtyChange)} {selected.baseUnit}
                    </span>
                  </span>
                )}
              </div>
            )}

            <Input
              label="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details about this adjustment..."
            />

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={adjustMutation.isPending}>
                <ArrowUpCircle className="w-4 h-4" />
                Submit Adjustment
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

// Main Inventory Page
export default function Inventory() {
  const [activeTab, setActiveTab] = useState('Stock Levels');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inventory Management</h1>
        <p className="text-gray-500 mt-1">Track stock levels, receive goods, and manage adjustments</p>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className="flex items-center gap-2">
                {tab === 'Stock Levels' && <Package className="w-4 h-4" />}
                {tab === 'Receive Stock' && <ArrowDownCircle className="w-4 h-4" />}
                {tab === 'Adjustments' && <ArrowUpCircle className="w-4 h-4" />}
                {tab}
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'Stock Levels' && <StockLevels />}
      {activeTab === 'Receive Stock' && <ReceiveStock />}
      {activeTab === 'Adjustments' && <Adjustments />}
    </div>
  );
}
