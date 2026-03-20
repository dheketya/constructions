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
import toast from 'react-hot-toast';
import { Plus, Eye, Package, Search, Trash2, PackageCheck } from 'lucide-react';
import { formatCurrency } from '../lib/currency';

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const statusColors = {
  DRAFT: 'gray',
  PENDING: 'yellow',
  APPROVED: 'blue',
  PARTIAL: 'purple',
  RECEIVED: 'green',
  CANCELLED: 'red',
};

export default function PurchaseOrders() {
  const queryClient = useQueryClient();
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [viewPO, setViewPO] = useState(null);
  const [receivePO, setReceivePO] = useState(null);
  const [receiveItems, setReceiveItems] = useState([]);

  // PO creation form
  const [poForm, setPoForm] = useState({
    supplierId: '',
    expectedDate: '',
    notes: '',
    items: [{ productSearch: '', productId: '', productName: '', unitName: '', qtyOrdered: '', unitCost: '' }],
  });
  const [productSearchResults, setProductSearchResults] = useState({});

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', supplierFilter, statusFilter],
    queryFn: () =>
      api
        .get('/purchase-orders', {
          params: {
            supplierId: supplierFilter || undefined,
            status: statusFilter || undefined,
          },
        })
        .then((res) => res.data),
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers-list'],
    queryFn: () => api.get('/suppliers').then((res) => res.data),
  });

  const { data: poDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['purchase-order', viewPO],
    queryFn: () => api.get(`/purchase-orders/${viewPO}`).then((res) => res.data),
    enabled: !!viewPO,
  });

  const { data: receiveDetail, isLoading: receiveLoading } = useQuery({
    queryKey: ['purchase-order-receive', receivePO],
    queryFn: () => api.get(`/purchase-orders/${receivePO}`).then((res) => res.data),
    enabled: !!receivePO,
  });

  const createMutation = useMutation({
    mutationFn: (data) => api.post('/purchase-orders', data),
    onSuccess: () => {
      toast.success('Purchase order created');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      closeCreate();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create PO');
    },
  });

  const receiveMutation = useMutation({
    mutationFn: ({ id, items }) =>
      api.post(`/purchase-orders/${id}/receive`, { items }),
    onSuccess: () => {
      toast.success('Goods received successfully');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      setReceivePO(null);
      setReceiveItems([]);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to receive goods');
    },
  });

  function closeCreate() {
    setShowCreate(false);
    setPoForm({
      supplierId: '',
      expectedDate: '',
      notes: '',
      items: [{ productSearch: '', productId: '', productName: '', unitName: '', qtyOrdered: '', unitCost: '' }],
    });
    setProductSearchResults({});
  }

  function addLineItem() {
    setPoForm({
      ...poForm,
      items: [
        ...poForm.items,
        { productSearch: '', productId: '', productName: '', unitName: '', qtyOrdered: '', unitCost: '' },
      ],
    });
  }

  function removeLineItem(index) {
    if (poForm.items.length <= 1) return;
    setPoForm({
      ...poForm,
      items: poForm.items.filter((_, i) => i !== index),
    });
  }

  function updateLineItem(index, field, value) {
    const newItems = [...poForm.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setPoForm({ ...poForm, items: newItems });
  }

  async function searchProducts(index, query) {
    updateLineItem(index, 'productSearch', query);
    if (query.length < 2) {
      setProductSearchResults((prev) => ({ ...prev, [index]: [] }));
      return;
    }
    try {
      const res = await api.get('/products', { params: { search: query } });
      const products = res.data?.data || res.data?.products || (Array.isArray(res.data) ? res.data : []);
      setProductSearchResults((prev) => ({ ...prev, [index]: products }));
    } catch {
      setProductSearchResults((prev) => ({ ...prev, [index]: [] }));
    }
  }

  function selectProduct(index, product) {
    const newItems = [...poForm.items];
    newItems[index] = {
      ...newItems[index],
      productId: product.id,
      productName: product.name,
      productSearch: product.name,
      unitName: product.baseUnit || product.unitName || '',
      unitCost: product.costPrice || '',
    };
    setPoForm({ ...poForm, items: newItems });
    setProductSearchResults((prev) => ({ ...prev, [index]: [] }));
  }

  function handleCreateSubmit(e) {
    e.preventDefault();
    const items = poForm.items
      .filter((item) => item.productId && item.qtyOrdered)
      .map((item) => ({
        productId: item.productId,
        unitName: item.unitName,
        qtyOrdered: Number(item.qtyOrdered),
        unitCost: Number(item.unitCost),
      }));

    if (items.length === 0) {
      toast.error('Please add at least one item');
      return;
    }

    createMutation.mutate({
      supplierId: poForm.supplierId,
      expectedDate: poForm.expectedDate || undefined,
      notes: poForm.notes || undefined,
      items,
    });
  }

  function openReceive(poId) {
    setReceivePO(poId);
  }

  // Initialize receive items when detail loads
  const receiveDetailItems = receiveDetail?.items || [];
  if (receivePO && receiveDetailItems.length > 0 && receiveItems.length === 0) {
    setReceiveItems(
      receiveDetailItems.map((item) => ({
        id: item.id,
        productName: item.productName || item.product?.name,
        qtyOrdered: item.qtyOrdered,
        qtyReceived: item.qtyReceived || 0,
        qtyToReceive: 0,
      }))
    );
  }

  function handleReceiveSubmit(e) {
    e.preventDefault();
    const items = receiveItems
      .filter((item) => item.qtyToReceive > 0)
      .map((item) => ({
        poItemId: item.id,
        qtyReceived: Number(item.qtyToReceive),
      }));

    if (items.length === 0) {
      toast.error('Please enter quantities to receive');
      return;
    }

    receiveMutation.mutate({ id: receivePO, items });
  }

  const purchaseOrders = data?.data || data?.purchaseOrders || (Array.isArray(data) ? data : []);
  const supplierList = Array.isArray(suppliers) ? suppliers : (suppliers?.data || suppliers?.suppliers || []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Purchase Orders</h1>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4" />
          Create PO
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Select
              label="Supplier"
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
            >
              <option value="">All Suppliers</option>
              {supplierList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="PARTIAL">Partial</option>
              <option value="RECEIVED">Received</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* PO Table */}
      <Card>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-200 rounded" />
              ))}
            </div>
          ) : purchaseOrders.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No purchase orders found.</p>
            </div>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>PO #</Th>
                  <Th>Supplier</Th>
                  <Th>Date</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Total</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <tbody>
                {purchaseOrders.map((po) => (
                  <Tr key={po.id}>
                    <Td className="font-medium">#{po.poNumber}</Td>
                    <Td>{po.supplierName || po.supplier?.name}</Td>
                    <Td>{formatDate(po.createdAt)}</Td>
                    <Td>
                      <Badge color={statusColors[po.status] || 'gray'}>
                        {po.status}
                      </Badge>
                    </Td>
                    <Td className="text-right font-medium">
                      {formatCurrency(po.totalAmount || po.total || 0)}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewPO(po.id)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        {po.status !== 'RECEIVED' && po.status !== 'CANCELLED' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openReceive(po.id)}
                          >
                            <PackageCheck className="w-4 h-4 text-green-600" />
                          </Button>
                        )}
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create PO Modal */}
      <Modal
        open={showCreate}
        onClose={closeCreate}
        title="Create Purchase Order"
        size="xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Supplier"
              required
              value={poForm.supplierId}
              onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
            >
              <option value="">Select Supplier</option>
              {supplierList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input
              label="Expected Date"
              type="date"
              value={poForm.expectedDate}
              onChange={(e) =>
                setPoForm({ ...poForm, expectedDate: e.target.value })
              }
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Line Items
              </label>
              <Button type="button" variant="secondary" size="sm" onClick={addLineItem}>
                <Plus className="w-3 h-3" />
                Add Item
              </Button>
            </div>

            <div className="space-y-3">
              {poForm.items.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-12 gap-2 items-end p-3 bg-gray-50 rounded-lg"
                >
                  <div className="col-span-4 relative">
                    <Input
                      label={index === 0 ? 'Product' : undefined}
                      placeholder="Search product..."
                      value={item.productSearch}
                      onChange={(e) => searchProducts(index, e.target.value)}
                    />
                    {(productSearchResults[index] || []).length > 0 && (
                      <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                        {productSearchResults[index].map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100"
                            onClick={() => selectProduct(index, p)}
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="col-span-2">
                    <Input
                      label={index === 0 ? 'Unit' : undefined}
                      placeholder="Unit"
                      value={item.unitName}
                      onChange={(e) =>
                        updateLineItem(index, 'unitName', e.target.value)
                      }
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      label={index === 0 ? 'Qty' : undefined}
                      type="number"
                      min="1"
                      placeholder="0"
                      value={item.qtyOrdered}
                      onChange={(e) =>
                        updateLineItem(index, 'qtyOrdered', e.target.value)
                      }
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      label={index === 0 ? 'Unit Cost' : undefined}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={item.unitCost}
                      onChange={(e) =>
                        updateLineItem(index, 'unitCost', e.target.value)
                      }
                    />
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLineItem(index)}
                      disabled={poForm.items.length <= 1}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Total */}
            <div className="text-right mt-3">
              <span className="text-sm text-gray-500">Total: </span>
              <span className="text-lg font-bold">
                {formatCurrency(
                  poForm.items.reduce(
                    (sum, item) =>
                      sum + (Number(item.qtyOrdered) || 0) * (Number(item.unitCost) || 0),
                    0
                  )
                )}
              </span>
            </div>
          </div>

          <Input
            label="Notes"
            value={poForm.notes}
            onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
          />

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={closeCreate}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create Purchase Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* View PO Detail Modal */}
      <Modal
        open={!!viewPO}
        onClose={() => setViewPO(null)}
        title="Purchase Order Details"
        size="lg"
      >
        {detailLoading ? (
          <div className="animate-pulse space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-6 bg-gray-200 rounded" />
            ))}
          </div>
        ) : poDetail ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">PO Number</p>
                <p className="font-semibold">#{poDetail.poNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Supplier</p>
                <p className="font-semibold">
                  {poDetail.supplierName || poDetail.supplier?.name}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Date</p>
                <p className="font-semibold">{formatDate(poDetail.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Status</p>
                <Badge color={statusColors[poDetail.status] || 'gray'}>
                  {poDetail.status}
                </Badge>
              </div>
              {poDetail.expectedDate && (
                <div>
                  <p className="text-sm text-gray-500">Expected Date</p>
                  <p className="font-semibold">{formatDate(poDetail.expectedDate)}</p>
                </div>
              )}
              {poDetail.notes && (
                <div className="col-span-2">
                  <p className="text-sm text-gray-500">Notes</p>
                  <p className="font-semibold">{poDetail.notes}</p>
                </div>
              )}
            </div>

            <Table>
              <Thead>
                <Tr>
                  <Th>Product</Th>
                  <Th>Unit</Th>
                  <Th className="text-right">Qty Ordered</Th>
                  <Th className="text-right">Qty Received</Th>
                  <Th className="text-right">Unit Cost</Th>
                  <Th className="text-right">Subtotal</Th>
                </Tr>
              </Thead>
              <tbody>
                {(poDetail.items || []).map((item, idx) => (
                  <Tr key={idx}>
                    <Td>{item.productName || item.product?.name}</Td>
                    <Td>{item.unitName || '-'}</Td>
                    <Td className="text-right">{item.qtyOrdered}</Td>
                    <Td className="text-right">{item.qtyReceived || 0}</Td>
                    <Td className="text-right">{formatCurrency(item.unitCost)}</Td>
                    <Td className="text-right font-medium">
                      {formatCurrency(item.qtyOrdered * item.unitCost)}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>

            <div className="text-right">
              <span className="text-sm text-gray-500">Total: </span>
              <span className="text-xl font-bold">{formatCurrency(poDetail.totalAmount || poDetail.total || 0)}</span>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Receive Goods Modal */}
      <Modal
        open={!!receivePO}
        onClose={() => {
          setReceivePO(null);
          setReceiveItems([]);
        }}
        title="Receive Goods"
        size="lg"
      >
        {receiveLoading ? (
          <div className="animate-pulse space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-6 bg-gray-200 rounded" />
            ))}
          </div>
        ) : receiveItems.length > 0 ? (
          <form onSubmit={handleReceiveSubmit} className="space-y-4">
            <Table>
              <Thead>
                <Tr>
                  <Th>Product</Th>
                  <Th className="text-right">Ordered</Th>
                  <Th className="text-right">Previously Received</Th>
                  <Th className="text-right">Qty to Receive</Th>
                </Tr>
              </Thead>
              <tbody>
                {receiveItems.map((item, idx) => (
                  <Tr key={idx}>
                    <Td className="font-medium">{item.productName}</Td>
                    <Td className="text-right">{item.qtyOrdered}</Td>
                    <Td className="text-right">{item.qtyReceived}</Td>
                    <Td className="text-right">
                      <input
                        type="number"
                        min="0"
                        max={item.qtyOrdered - item.qtyReceived}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                        value={item.qtyToReceive}
                        onChange={(e) => {
                          const newItems = [...receiveItems];
                          newItems[idx] = {
                            ...newItems[idx],
                            qtyToReceive: Number(e.target.value) || 0,
                          };
                          setReceiveItems(newItems);
                        }}
                      />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setReceivePO(null);
                  setReceiveItems([]);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" loading={receiveMutation.isPending}>
                Confirm Receipt
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-gray-500">Loading items...</p>
        )}
      </Modal>
    </div>
  );
}
