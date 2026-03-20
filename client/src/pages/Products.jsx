import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { formatCurrency } from '../lib/currency';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { Table, Thead, Th, Td, Tr } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import useAuthStore from '../stores/authStore';
import { Plus, Search, Edit, Trash2, Package } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '',
  sku: '',
  barcode: '',
  description: '',
  baseUnit: '',
  categoryId: '',
  reorderLevel: 0,
  costPrice: 0,
  sellPrice: 0,
  location: '',
  unitConversions: [],
};


export default function Products() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const limit = 20;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Fetch products
  const { data: productsData, isLoading, isError, error } = useQuery({
    queryKey: ['products', search, categoryId, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (categoryId) params.set('categoryId', categoryId);
      params.set('page', page);
      params.set('limit', limit);
      const { data } = await api.get(`/products?${params.toString()}`);
      return data;
    },
    keepPreviousData: true,
  });

  const products = productsData?.products || productsData?.data || [];
  const totalPages = productsData?.totalPages || Math.ceil((productsData?.total || 0) / limit) || 1;

  // Fetch categories for filter and modal
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await api.get('/categories');
      return data;
    },
  });

  const categories = categoriesData?.categories || categoriesData?.data || categoriesData || [];

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingProduct) {
        return api.put(`/products/${editingProduct.id}`, payload);
      }
      return api.post('/products', payload);
    },
    onSuccess: () => {
      toast.success(editingProduct ? 'Product updated' : 'Product created');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      closeModal();
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to save product');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => api.delete(`/products/${id}`),
    onSuccess: () => {
      toast.success('Product deleted');
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to delete product');
    },
  });

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      description: product.description || '',
      baseUnit: product.baseUnit || '',
      categoryId: product.categoryId || '',
      reorderLevel: product.reorderLevel || 0,
      costPrice: product.costPrice || 0,
      sellPrice: product.sellPrice || 0,
      location: product.location || '',
      unitConversions: product.unitConversions || [],
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingProduct(null);
    setForm(emptyForm);
  };

  const handleFormChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const addUnitConversion = () => {
    setForm((prev) => ({
      ...prev,
      unitConversions: [...prev.unitConversions, { unitName: '', factor: 1, sellPrice: 0 }],
    }));
  };

  const removeUnitConversion = (index) => {
    setForm((prev) => ({
      ...prev,
      unitConversions: prev.unitConversions.filter((_, i) => i !== index),
    }));
  };

  const updateUnitConversion = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      unitConversions: prev.unitConversions.map((uc, i) =>
        i === index ? { ...uc, [field]: value } : uc
      ),
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      reorderLevel: Number(form.reorderLevel),
      costPrice: Number(form.costPrice),
      sellPrice: Number(form.sellPrice),
      categoryId: form.categoryId || undefined,
      unitConversions: form.unitConversions.map((uc) => ({
        unitName: uc.unitName,
        factor: Number(uc.factor),
        sellPrice: Number(uc.sellPrice),
      })),
    });
  };

  const handleDelete = (product) => {
    if (window.confirm(`Delete "${product.name}"? This action can be undone later.`)) {
      deleteMutation.mutate(product.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[var(--color-primary-light)] rounded-lg">
            <Package className="w-6 h-6 text-[var(--color-primary)]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Products</h1>
            <p className="text-sm text-gray-500">Manage your construction materials inventory</p>
          </div>
        </div>
        {isAdmin && (
          <Button onClick={openAddModal}>
            <Plus className="w-4 h-4" />
            Add Product
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search products by name, SKU, or barcode..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)]"
              />
            </div>
            <div className="w-full sm:w-56">
              <Select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Product Table */}
      <Card>
        {isLoading ? (
          <CardContent>
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin w-8 h-8 border-4 border-[var(--color-primary)] border-t-transparent rounded-full" />
            </div>
          </CardContent>
        ) : isError ? (
          <CardContent>
            <div className="text-center py-12 text-red-600">
              {error?.response?.data?.error || 'Failed to load products'}
            </div>
          </CardContent>
        ) : products.length === 0 ? (
          <CardContent>
            <div className="text-center py-12 text-gray-500">
              <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="font-medium">No products found</p>
              <p className="text-sm mt-1">Try adjusting your search or filter criteria</p>
            </div>
          </CardContent>
        ) : (
          <>
            <Table>
              <Thead>
                <tr>
                  <Th>Name</Th>
                  <Th>SKU</Th>
                  <Th>Category</Th>
                  <Th>Base Unit</Th>
                  <Th className="text-right">Stock Qty</Th>
                  <Th className="text-right">Sell Price</Th>
                  <Th>Status</Th>
                  {isAdmin && <Th className="text-right">Actions</Th>}
                </tr>
              </Thead>
              <tbody>
                {products.map((product) => {
                  const lowStock = product.stockQty != null && product.reorderLevel != null && product.stockQty < product.reorderLevel;
                  return (
                    <Tr key={product.id}>
                      <Td>
                        <div className="font-medium text-gray-900">{product.name}</div>
                      </Td>
                      <Td>
                        <span className="font-mono text-xs text-gray-500">{product.sku}</span>
                      </Td>
                      <Td>{product.category?.name || '—'}</Td>
                      <Td>{product.baseUnit}</Td>
                      <Td className="text-right">
                        <span className={lowStock ? 'text-red-600 font-semibold' : ''}>
                          {product.stockQty ?? 0}
                        </span>
                      </Td>
                      <Td className="text-right font-medium">{formatCurrency(product.sellPrice)}</Td>
                      <Td>
                        <Badge color={product.active !== false ? 'green' : 'gray'}>
                          {product.active !== false ? 'Active' : 'Inactive'}
                        </Badge>
                      </Td>
                      {isAdmin && (
                        <Td className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(product)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(product)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </Td>
                      )}
                    </Tr>
                  );
                })}
              </tbody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
                <p className="text-sm text-gray-500">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Add/Edit Product Modal */}
      {isAdmin && (
        <Modal open={modalOpen} onClose={closeModal} title={editingProduct ? 'Edit Product' : 'Add Product'} size="lg">
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Name"
                value={form.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                placeholder="e.g. Portland Cement"
                required
              />
              <Input
                label="SKU"
                value={form.sku}
                onChange={(e) => handleFormChange('sku', e.target.value)}
                placeholder="e.g. CEM-001"
                required
              />
              <Input
                label="Barcode"
                value={form.barcode}
                onChange={(e) => handleFormChange('barcode', e.target.value)}
                placeholder="Optional barcode"
              />
              <Input
                label="Base Unit"
                value={form.baseUnit}
                onChange={(e) => handleFormChange('baseUnit', e.target.value)}
                placeholder="e.g. bag, piece, meter"
                required
              />
              <Select
                label="Category"
                value={form.categoryId}
                onChange={(e) => handleFormChange('categoryId', e.target.value)}
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Reorder Level"
                type="number"
                min="0"
                value={form.reorderLevel}
                onChange={(e) => handleFormChange('reorderLevel', e.target.value)}
              />
              <Input
                label="Cost Price ($)"
                type="number"
                min="0"
                step="0.01"
                value={form.costPrice}
                onChange={(e) => handleFormChange('costPrice', e.target.value)}
              />
              <Input
                label="Sell Price ($)"
                type="number"
                min="0"
                step="0.01"
                value={form.sellPrice}
                onChange={(e) => handleFormChange('sellPrice', e.target.value)}
              />
              <Input
                label="Location"
                value={form.location}
                onChange={(e) => handleFormChange('location', e.target.value)}
                placeholder="e.g. Aisle 3, Shelf B"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-[var(--color-primary)] resize-none"
                rows={3}
                value={form.description}
                onChange={(e) => handleFormChange('description', e.target.value)}
                placeholder="Product description..."
              />
            </div>

            {/* Unit Conversions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-gray-700">Unit Conversions</label>
                <Button type="button" variant="secondary" size="sm" onClick={addUnitConversion}>
                  <Plus className="w-3 h-3" />
                  Add Unit
                </Button>
              </div>

              {form.unitConversions.length === 0 && (
                <p className="text-sm text-gray-400">No unit conversions added. Click "Add Unit" to define alternative selling units.</p>
              )}

              {form.unitConversions.map((uc, index) => (
                <div key={index} className="flex items-end gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <Input
                      label="Unit Name"
                      value={uc.unitName}
                      onChange={(e) => updateUnitConversion(index, 'unitName', e.target.value)}
                      placeholder="e.g. box"
                      required
                    />
                  </div>
                  <div className="w-28">
                    <Input
                      label="Factor"
                      type="number"
                      min="0"
                      step="any"
                      value={uc.factor}
                      onChange={(e) => updateUnitConversion(index, 'factor', e.target.value)}
                      required
                    />
                  </div>
                  <div className="w-32">
                    <Input
                      label="Sell Price ($)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={uc.sellPrice}
                      onChange={(e) => updateUnitConversion(index, 'sellPrice', e.target.value)}
                      required
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeUnitConversion(index)}
                    className="mb-1"
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={closeModal}>
                Cancel
              </Button>
              <Button type="submit" loading={saveMutation.isPending}>
                {editingProduct ? 'Update Product' : 'Create Product'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
