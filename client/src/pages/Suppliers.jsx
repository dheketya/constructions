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
import toast from 'react-hot-toast';
import { Search, Plus, Edit2, DollarSign, Truck } from 'lucide-react';

const emptyForm = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  paymentTerms: '',
};

const emptyPayment = {
  amount: '',
  method: 'CASH',
  referenceNo: '',
  notes: '',
};

export default function Suppliers() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [paymentSupplier, setPaymentSupplier] = useState(null);
  const [paymentForm, setPaymentForm] = useState(emptyPayment);

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers', search],
    queryFn: () =>
      api.get('/suppliers', { params: { search } }).then((res) => res.data),
  });

  const saveMutation = useMutation({
    mutationFn: (data) =>
      editing
        ? api.put(`/suppliers/${editing.id}`, data)
        : api.post('/suppliers', data),
    onSuccess: () => {
      toast.success(editing ? 'Supplier updated' : 'Supplier added');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      closeForm();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save supplier');
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({ id, data }) => api.post(`/suppliers/${id}/payment`, data),
    onSuccess: () => {
      toast.success('Payment recorded successfully');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      closePayment();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to record payment');
    },
  });

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(supplier) {
    setEditing(supplier);
    setForm({
      name: supplier.name || '',
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      paymentTerms: supplier.paymentTerms || '',
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function openPayment(supplier) {
    setPaymentSupplier(supplier);
    setPaymentForm(emptyPayment);
  }

  function closePayment() {
    setPaymentSupplier(null);
    setPaymentForm(emptyPayment);
  }

  function handleSubmit(e) {
    e.preventDefault();
    saveMutation.mutate(form);
  }

  function handlePaymentSubmit(e) {
    e.preventDefault();
    paymentMutation.mutate({
      id: paymentSupplier.id,
      data: {
        ...paymentForm,
        amount: Number(paymentForm.amount),
      },
    });
  }

  const suppliers = data?.suppliers || data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Suppliers</h1>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4" />
          Add Supplier
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search suppliers..."
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Suppliers Table */}
      <Card>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-200 rounded" />
              ))}
            </div>
          ) : suppliers.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Truck className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No suppliers found.</p>
            </div>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Contact Person</Th>
                  <Th>Phone</Th>
                  <Th>Payment Terms</Th>
                  <Th className="text-right">Balance Due</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <tbody>
                {suppliers.map((s) => (
                  <Tr key={s.id}>
                    <Td className="font-medium">{s.name}</Td>
                    <Td>{s.contactPerson || '-'}</Td>
                    <Td>{s.phone || '-'}</Td>
                    <Td>{s.paymentTerms || '-'}</Td>
                    <Td className="text-right font-medium">
                      {formatCurrency(s.balanceDue || 0)}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openPayment(s)}
                        >
                          <DollarSign className="w-4 h-4 text-green-600" />
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Supplier Modal */}
      <Modal
        open={showForm}
        onClose={closeForm}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Contact Person"
            value={form.contactPerson}
            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
          />
          <Input
            label="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Input
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <Input
            label="Payment Terms"
            placeholder="e.g. Net 30, COD"
            value={form.paymentTerms}
            onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={closeForm}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Update' : 'Add'} Supplier
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={!!paymentSupplier}
        onClose={closePayment}
        title={`Record Payment - ${paymentSupplier?.name || ''}`}
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-4">
          <Input
            label="Amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={paymentForm.amount}
            onChange={(e) =>
              setPaymentForm({ ...paymentForm, amount: e.target.value })
            }
          />
          <Select
            label="Payment Method"
            value={paymentForm.method}
            onChange={(e) =>
              setPaymentForm({ ...paymentForm, method: e.target.value })
            }
          >
            <option value="CASH">Cash</option>
            <option value="CHECK">Check</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="GCASH">GCash</option>
          </Select>
          <Input
            label="Reference No."
            value={paymentForm.referenceNo}
            onChange={(e) =>
              setPaymentForm({ ...paymentForm, referenceNo: e.target.value })
            }
          />
          <Input
            label="Notes"
            value={paymentForm.notes}
            onChange={(e) =>
              setPaymentForm({ ...paymentForm, notes: e.target.value })
            }
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={closePayment}>
              Cancel
            </Button>
            <Button type="submit" loading={paymentMutation.isPending}>
              Record Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
