import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { formatCurrency } from '../lib/currency';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import Card, { CardContent } from '../components/ui/Card';
import { Table, Thead, Th, Td, Tr } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import toast from 'react-hot-toast';
import { Search, Eye, Ban, FileText, CheckCircle } from 'lucide-react';

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const statusColors = {
  QUOTATION: 'gray',
  SALES_ORDER: 'blue',
  INVOICE: 'yellow',
  COMPLETED: 'green',
  VOID: 'red',
};

const statusLabels = {
  QUOTATION: 'Quotation',
  SALES_ORDER: 'Sales Order',
  INVOICE: 'Unpaid',
  COMPLETED: 'Paid',
  VOID: 'Void',
};

export default function Sales() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [viewSale, setViewSale] = useState(null);
  const [voidConfirm, setVoidConfirm] = useState(null);
  const [markPaidConfirm, setMarkPaidConfirm] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentRef, setPaymentRef] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['sales', { search, dateFrom, dateTo, status }],
    queryFn: () =>
      api
        .get('/sales', { params: { search, dateFrom, dateTo, status } })
        .then((res) => res.data),
  });

  const { data: saleDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['sale', viewSale],
    queryFn: () => api.get(`/sales/${viewSale}`).then((res) => res.data),
    enabled: !!viewSale,
  });

  const voidMutation = useMutation({
    mutationFn: (id) => api.post(`/sales/${id}/void`),
    onSuccess: () => {
      toast.success('Sale voided successfully');
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['sale'] });
      setVoidConfirm(null);
      setViewSale(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to void sale');
    },
  });

  const markPaidMutation = useMutation({
    mutationFn: ({ id, payments }) => api.post(`/sales/${id}/mark-paid`, { payments }),
    onSuccess: () => {
      toast.success('Sale marked as paid');
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['sale'] });
      setMarkPaidConfirm(null);
      setPaymentMethod('CASH');
      setPaymentRef('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to mark sale as paid');
    },
  });

  const handleMarkPaid = () => {
    if (!markPaidConfirm) return;
    const unpaid = markPaidConfirm.totalAmount - markPaidConfirm.paidAmount;
    markPaidMutation.mutate({
      id: markPaidConfirm.id,
      payments: unpaid > 0 ? [{
        method: paymentMethod,
        amount: unpaid,
        referenceNo: paymentRef || null,
      }] : [],
    });
  };

  const sales = data?.data || data?.sales || (Array.isArray(data) ? data : []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Sales History</h1>
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search invoice #, customer..."
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Input
              type="date"
              label="From"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <Input
              type="date"
              label="To"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="INVOICE">Unpaid</option>
              <option value="COMPLETED">Paid</option>
              <option value="VOID">Void</option>
              <option value="QUOTATION">Quotation</option>
              <option value="SALES_ORDER">Sales Order</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Sales Table */}
      <Card>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-200 rounded" />
              ))}
            </div>
          ) : sales.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No sales found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <Thead>
                  <Tr>
                    <Th>Invoice #</Th>
                    <Th>Date</Th>
                    <Th>Customer</Th>
                    <Th>Items</Th>
                    <Th className="text-right">Total</Th>
                    <Th className="text-right">Paid</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <tbody>
                  {sales.map((sale) => (
                    <Tr key={sale.id}>
                      <Td className="font-medium">{sale.invoiceNo}</Td>
                      <Td>{formatDate(sale.createdAt)}</Td>
                      <Td>{sale.customer?.name || 'Walk-in'}</Td>
                      <Td>{sale.items?.length || 0}</Td>
                      <Td className="text-right font-medium">{formatCurrency(sale.totalAmount)}</Td>
                      <Td className="text-right">{formatCurrency(sale.paidAmount)}</Td>
                      <Td>
                        <Badge color={statusColors[sale.status] || 'gray'}>
                          {statusLabels[sale.status] || sale.status}
                        </Badge>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewSale(sale.id)}
                            title="View details"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {sale.status === 'INVOICE' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setMarkPaidConfirm(sale)}
                              title="Mark as paid"
                            >
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            </Button>
                          )}
                          {sale.status !== 'VOID' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setVoidConfirm(sale)}
                              title="Void sale"
                            >
                              <Ban className="w-4 h-4 text-red-500" />
                            </Button>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Sale Detail Modal */}
      <Modal
        open={!!viewSale}
        onClose={() => setViewSale(null)}
        title="Sale Details"
        size="lg"
      >
        {detailLoading ? (
          <div className="animate-pulse space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-6 bg-gray-200 rounded" />
            ))}
          </div>
        ) : saleDetail ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Invoice Number</p>
                <p className="font-semibold">{saleDetail.invoiceNo}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Date</p>
                <p className="font-semibold">{formatDate(saleDetail.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Customer</p>
                <p className="font-semibold">
                  {saleDetail.customer?.name || 'Walk-in'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Cashier</p>
                <p className="font-semibold">{saleDetail.cashier?.name || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Status</p>
                <Badge color={statusColors[saleDetail.status] || 'gray'}>
                  {statusLabels[saleDetail.status] || saleDetail.status}
                </Badge>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Items</h4>
              <Table>
                <Thead>
                  <Tr>
                    <Th>Product</Th>
                    <Th>Unit</Th>
                    <Th className="text-right">Qty</Th>
                    <Th className="text-right">Unit Price</Th>
                    <Th className="text-right">Discount</Th>
                    <Th className="text-right">Subtotal</Th>
                  </Tr>
                </Thead>
                <tbody>
                  {(saleDetail.items || []).map((item, idx) => (
                    <Tr key={idx}>
                      <Td>{item.product?.name || '-'}</Td>
                      <Td>{item.unitName}</Td>
                      <Td className="text-right">{item.qty}</Td>
                      <Td className="text-right">{formatCurrency(item.unitPrice)}</Td>
                      <Td className="text-right">{item.discount > 0 ? `${formatCurrency(item.discount)}` : '-'}</Td>
                      <Td className="text-right font-medium">{formatCurrency(item.total)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>

            <div className="flex justify-end">
              <div className="text-right space-y-1 border-t pt-3">
                {saleDetail.discountAmount > 0 && (
                  <p className="text-sm text-gray-500">
                    Subtotal: <span className="font-medium">{formatCurrency(saleDetail.subtotal)}</span>
                  </p>
                )}
                {saleDetail.discountAmount > 0 && (
                  <p className="text-sm text-red-500">
                    Discount: -{formatCurrency(saleDetail.discountAmount)}
                  </p>
                )}
                <p className="text-sm text-gray-500">
                  Total: <span className="text-lg font-bold text-gray-900">{formatCurrency(saleDetail.totalAmount)}</span>
                </p>
                <p className="text-sm text-gray-500">
                  Paid: <span className="font-semibold">{formatCurrency(saleDetail.paidAmount)}</span>
                </p>
                {saleDetail.changeAmount > 0 && (
                  <p className="text-sm text-gray-500">
                    Change: <span className="font-semibold">{formatCurrency(saleDetail.changeAmount)}</span>
                  </p>
                )}
              </div>
            </div>

            {(saleDetail.payments || []).length > 0 && (
              <div>
                <h4 className="font-semibold mb-2">Payments</h4>
                <Table>
                  <Thead>
                    <Tr>
                      <Th>Date</Th>
                      <Th>Method</Th>
                      <Th className="text-right">Amount</Th>
                      <Th>Reference</Th>
                    </Tr>
                  </Thead>
                  <tbody>
                    {saleDetail.payments.map((p, idx) => (
                      <Tr key={idx}>
                        <Td>{formatDate(p.createdAt)}</Td>
                        <Td>{p.method}</Td>
                        <Td className="text-right">{formatCurrency(p.amount)}</Td>
                        <Td>{p.referenceNo || '-'}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}

            {/* Mark as Paid button inside detail view */}
            {saleDetail.status === 'INVOICE' && (
              <div className="flex justify-end pt-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    setViewSale(null);
                    setMarkPaidConfirm(saleDetail);
                  }}
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Mark as Paid
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Mark Paid Modal */}
      <Modal
        open={!!markPaidConfirm}
        onClose={() => { setMarkPaidConfirm(null); setPaymentMethod('CASH'); setPaymentRef(''); }}
        title="Mark Sale as Paid"
        size="sm"
      >
        {markPaidConfirm && (
          <div className="space-y-4">
            <div className="bg-[var(--color-primary-light)] border border-[var(--color-primary-200)] rounded-lg p-4">
              <p className="text-sm text-[var(--color-primary-dark)]">
                Invoice: <span className="font-bold">{markPaidConfirm.invoiceNo}</span>
              </p>
              <p className="text-sm text-[var(--color-primary-dark)] mt-1">
                Total: <span className="font-bold">{formatCurrency(markPaidConfirm.totalAmount)}</span>
              </p>
              <p className="text-sm text-[var(--color-primary-dark)] mt-1">
                Already Paid: <span className="font-bold">{formatCurrency(markPaidConfirm.paidAmount)}</span>
              </p>
              <p className="text-sm text-[var(--color-primary-dark)] mt-1 font-semibold">
                Remaining: {formatCurrency(markPaidConfirm.totalAmount - markPaidConfirm.paidAmount)}
              </p>
            </div>

            {markPaidConfirm.totalAmount - markPaidConfirm.paidAmount > 0 && (
              <>
                <Select
                  label="Payment Method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="GCASH">GCash</option>
                </Select>

                {paymentMethod !== 'CASH' && (
                  <Input
                    label="Reference No"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Transaction reference"
                  />
                )}
              </>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => { setMarkPaidConfirm(null); setPaymentMethod('CASH'); setPaymentRef(''); }}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={markPaidMutation.isPending}
                onClick={handleMarkPaid}
              >
                Confirm Payment
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Void Confirmation Modal */}
      <Modal
        open={!!voidConfirm}
        onClose={() => setVoidConfirm(null)}
        title="Void Sale"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-gray-700">
            Are you sure you want to void invoice{' '}
            <span className="font-bold">{voidConfirm?.invoiceNo}</span>? This will restore
            stock and cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setVoidConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={voidMutation.isPending}
              onClick={() => voidMutation.mutate(voidConfirm.id)}
            >
              Void Sale
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
