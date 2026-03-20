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
import { Search, Plus, Edit2, FileText, Users } from 'lucide-react';


const emptyForm = {
  name: '',
  phone: '',
  email: '',
  address: '',
  creditLimit: '',
};

export default function Customers() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [statementCustomer, setStatementCustomer] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn: () =>
      api.get('/customers', { params: { search } }).then((res) => res.data),
  });

  const { data: statement, isLoading: statementLoading } = useQuery({
    queryKey: ['customer-statement', statementCustomer],
    queryFn: () =>
      api.get(`/customers/${statementCustomer}/statement`).then((res) => res.data),
    enabled: !!statementCustomer,
  });

  const saveMutation = useMutation({
    mutationFn: (data) =>
      editing
        ? api.put(`/customers/${editing.id}`, data)
        : api.post('/customers', data),
    onSuccess: () => {
      toast.success(editing ? 'Customer updated' : 'Customer added');
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      closeForm();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save customer');
    },
  });

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(customer) {
    setEditing(customer);
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      creditLimit: customer.creditLimit || '',
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function handleSubmit(e) {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      creditLimit: form.creditLimit ? Number(form.creditLimit) : 0,
    });
  }

  const customers = data?.customers || data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4" />
          Add Customer
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search customers..."
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Customers Table */}
      <Card>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-200 rounded" />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No customers found.</p>
            </div>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Phone</Th>
                  <Th>Email</Th>
                  <Th className="text-right">Credit Limit</Th>
                  <Th className="text-right">Balance Due</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <tbody>
                {customers.map((c) => (
                  <Tr key={c.id}>
                    <Td className="font-medium">{c.name}</Td>
                    <Td>{c.phone || '-'}</Td>
                    <Td>{c.email || '-'}</Td>
                    <Td className="text-right">{formatCurrency(c.creditLimit || 0)}</Td>
                    <Td className="text-right font-medium">
                      {formatCurrency(c.balanceDue || 0)}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setStatementCustomer(c.id)}
                        >
                          <FileText className="w-4 h-4" />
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

      {/* Add/Edit Customer Modal */}
      <Modal
        open={showForm}
        onClose={closeForm}
        title={editing ? 'Edit Customer' : 'Add Customer'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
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
            label="Credit Limit"
            type="number"
            min="0"
            step="0.01"
            value={form.creditLimit}
            onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={closeForm}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Update' : 'Add'} Customer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Statement Modal */}
      <Modal
        open={!!statementCustomer}
        onClose={() => setStatementCustomer(null)}
        title="Customer Statement"
        size="lg"
      >
        {statementLoading ? (
          <div className="animate-pulse space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-6 bg-gray-200 rounded" />
            ))}
          </div>
        ) : statement ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Customer</p>
                <p className="font-semibold">{statement.customerName || statement.customer?.name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Balance</p>
                <p className="font-semibold text-lg">
                  {formatCurrency(statement.totalBalance || statement.balance || 0)}
                </p>
              </div>
            </div>
            {(statement.transactions || statement.items || []).length > 0 && (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Date</Th>
                    <Th>Description</Th>
                    <Th className="text-right">Debit</Th>
                    <Th className="text-right">Credit</Th>
                    <Th className="text-right">Balance</Th>
                  </Tr>
                </Thead>
                <tbody>
                  {(statement.transactions || statement.items || []).map((t, idx) => (
                    <Tr key={idx}>
                      <Td>
                        {t.date
                          ? new Date(t.date).toLocaleDateString('en-PH')
                          : '-'}
                      </Td>
                      <Td>{t.description || t.invoiceNumber || '-'}</Td>
                      <Td className="text-right">
                        {t.debit ? formatCurrency(t.debit) : '-'}
                      </Td>
                      <Td className="text-right">
                        {t.credit ? formatCurrency(t.credit) : '-'}
                      </Td>
                      <Td className="text-right font-medium">
                        {formatCurrency(t.runningBalance || t.balance || 0)}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        ) : (
          <p className="text-gray-500">No statement data available.</p>
        )}
      </Modal>
    </div>
  );
}
