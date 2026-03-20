import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { formatCurrency } from '../lib/currency';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Card, { CardContent, CardHeader } from '../components/ui/Card';
import { Table, Thead, Th, Td, Tr } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import {
  BarChart3,
  TrendingUp,
  Package,
  Award,
  Truck,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';


const TABS = [
  { key: 'sales', label: 'Sales Report', icon: BarChart3 },
  { key: 'profit', label: 'Profit & Loss', icon: TrendingUp },
  { key: 'stock', label: 'Stock Movement', icon: Package },
  { key: 'bestsellers', label: 'Best Sellers', icon: Award },
  { key: 'supplier', label: 'Supplier Spend', icon: Truck },
];

function formatDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function formatDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ─── Sales Report ────────────────────────────────────────────────────────────

function SalesReport({ dateFrom, dateTo }) {
  const [groupBy, setGroupBy] = useState('day');

  const { data, isLoading } = useQuery({
    queryKey: ['report-sales', dateFrom, dateTo, groupBy],
    queryFn: () =>
      api.get('/reports/sales', { params: { dateFrom, dateTo, groupBy } }).then((r) => r.data),
    enabled: !!dateFrom && !!dateTo,
  });

  // API: { data: [{ period, transactionCount, totalAmount, ... }], totals: { transactionCount, totalAmount, ... } }
  const rows = data?.data || [];
  const totals = data?.totals || {};

  const chartData = rows.map((r) => ({
    date: formatDate(r.period),
    total: Number(r.totalAmount) || 0,
    transactions: r.transactionCount || 0,
  }));

  const avgSale = totals.transactionCount > 0
    ? (totals.totalAmount || 0) / totals.transactionCount
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Select label="Group By" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </Select>
      </div>

      {!dateFrom || !dateTo ? (
        <p className="text-gray-500 text-center py-8">Please select a date range to view the report.</p>
      ) : isLoading ? (
        <div className="animate-pulse h-64 bg-gray-200 rounded" />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent>
                <p className="text-sm text-gray-500">Total Sales</p>
                <p className="text-2xl font-bold">{formatCurrency(totals.totalAmount || 0)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-sm text-gray-500">Transactions</p>
                <p className="text-2xl font-bold">{totals.transactionCount || 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-sm text-gray-500">Average Sale</p>
                <p className="text-2xl font-bold">{formatCurrency(avgSale)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <Card>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} angle={-35} textAnchor="end" />
                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v.toLocaleString()}`} />
                    <Tooltip formatter={(value) => [formatCurrency(value), 'Sales']} />
                    <Bar dataKey="total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Detail Table */}
          {chartData.length > 0 && (
            <Card>
              <CardContent>
                <Table>
                  <Thead>
                    <Tr>
                      <Th>Period</Th>
                      <Th className="text-right">Transactions</Th>
                      <Th className="text-right">Total</Th>
                    </Tr>
                  </Thead>
                  <tbody>
                    {chartData.map((row, idx) => (
                      <Tr key={idx}>
                        <Td>{row.date}</Td>
                        <Td className="text-right">{row.transactions}</Td>
                        <Td className="text-right font-medium">{formatCurrency(row.total)}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </CardContent>
            </Card>
          )}

          {chartData.length === 0 && (
            <p className="text-gray-500 text-center py-8">No sales data for this period.</p>
          )}
        </>
      )}
    </div>
  );
}

// ─── Profit & Loss ───────────────────────────────────────────────────────────

function ProfitLoss({ dateFrom, dateTo }) {
  const { data, isLoading } = useQuery({
    queryKey: ['report-profit', dateFrom, dateTo],
    queryFn: () => api.get('/reports/profit', { params: { dateFrom, dateTo } }).then((r) => r.data),
    enabled: !!dateFrom && !!dateTo,
  });

  // API: { items: [{ productName, revenue, cost, grossProfit, margin, qtySold, ... }], totals: { ... } }
  const items = data?.items || [];
  const totals = data?.totals || {};

  if (!dateFrom || !dateTo)
    return <p className="text-gray-500 text-center py-8">Please select a date range.</p>;
  if (isLoading) return <div className="animate-pulse h-64 bg-gray-200 rounded" />;

  return (
    <div className="space-y-4">
      {/* Totals */}
      {totals.totalRevenue != null && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent>
              <p className="text-sm text-gray-500">Total Revenue</p>
              <p className="text-2xl font-bold">{formatCurrency(totals.totalRevenue)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-sm text-gray-500">Total Cost</p>
              <p className="text-2xl font-bold">{formatCurrency(totals.totalCost)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-sm text-gray-500">Gross Profit</p>
              <p className={`text-2xl font-bold ${totals.totalGrossProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(totals.totalGrossProfit)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-sm text-gray-500">Overall Margin</p>
              <p className="text-2xl font-bold">{totals.overallMargin?.toFixed(1)}%</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent>
          {items.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No data available.</p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Product</Th>
                  <Th className="text-right">Qty Sold</Th>
                  <Th className="text-right">Revenue</Th>
                  <Th className="text-right">Cost</Th>
                  <Th className="text-right">Profit</Th>
                  <Th className="text-right">Margin</Th>
                </Tr>
              </Thead>
              <tbody>
                {items.map((item, idx) => (
                  <Tr key={idx}>
                    <Td className="font-medium">{item.productName}</Td>
                    <Td className="text-right">{item.qtySold} {item.baseUnit}</Td>
                    <Td className="text-right">{formatCurrency(item.revenue)}</Td>
                    <Td className="text-right">{formatCurrency(item.cost)}</Td>
                    <Td className="text-right font-medium">
                      <span className={item.grossProfit >= 0 ? 'text-green-600' : 'text-red-600'}>
                        {formatCurrency(item.grossProfit)}
                      </span>
                    </Td>
                    <Td className="text-right">
                      <Badge color={item.margin >= 20 ? 'green' : item.margin >= 0 ? 'yellow' : 'red'}>
                        {item.margin.toFixed(1)}%
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Stock Movement ──────────────────────────────────────────────────────────

function StockMovement({ dateFrom, dateTo }) {
  const [productId, setProductId] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  const { data, isLoading } = useQuery({
    queryKey: ['report-stock-movement', productId, dateFrom, dateTo],
    queryFn: () =>
      api.get('/reports/stock-movement', { params: { productId, dateFrom, dateTo } }).then((r) => r.data),
  });

  async function handleSearch(query) {
    setProductSearch(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await api.get('/products', { params: { search: query } });
      setSearchResults(res.data?.data || res.data || []);
    } catch {
      setSearchResults([]);
    }
  }

  function selectProduct(p) {
    setProductId(p.id);
    setProductSearch(p.name);
    setSearchResults([]);
  }

  function clearProduct() {
    setProductId('');
    setProductSearch('');
  }

  // API returns array: [{ type: 'RECEIPT'|'ADJUSTMENT', productName, qty, batchRef, reason, notes, user, date }]
  const movements = Array.isArray(data) ? data : [];

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Input
          label="Filter by Product (optional)"
          placeholder="Search products..."
          value={productSearch}
          onChange={(e) => handleSearch(e.target.value)}
        />
        {productId && (
          <button
            onClick={clearProduct}
            className="absolute right-2 top-8 text-xs text-[var(--color-primary)] hover:underline"
          >
            Clear
          </button>
        )}
        {searchResults.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
            {searchResults.map((p) => (
              <button
                key={p.id}
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100"
                onClick={() => selectProduct(p)}
              >
                {p.name} <span className="text-gray-400">({p.sku})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="animate-pulse h-40 bg-gray-200 rounded" />
      ) : (
        <Card>
          <CardContent>
            {movements.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No movements found for this period.</p>
            ) : (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Date</Th>
                    <Th>Type</Th>
                    <Th>Product</Th>
                    <Th className="text-right">Qty</Th>
                    <Th>Reference / Reason</Th>
                    <Th>User</Th>
                  </Tr>
                </Thead>
                <tbody>
                  {movements.map((m, idx) => (
                    <Tr key={idx}>
                      <Td>{formatDateTime(m.date)}</Td>
                      <Td>
                        <Badge color={m.type === 'RECEIPT' ? 'green' : m.qty > 0 ? 'blue' : 'red'}>
                          {m.type}
                        </Badge>
                      </Td>
                      <Td className="font-medium">{m.productName}</Td>
                      <Td className={`text-right font-medium ${m.qty > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {m.qty > 0 ? '+' : ''}{m.qty} {m.baseUnit}
                      </Td>
                      <Td>
                        {m.type === 'RECEIPT'
                          ? (m.batchRef || '-')
                          : `${m.reason || ''}${m.notes ? ` - ${m.notes}` : ''}`
                        }
                      </Td>
                      <Td>{m.user || '-'}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Best Sellers ────────────────────────────────────────────────────────────

function BestSellers({ dateFrom, dateTo }) {
  const { data, isLoading } = useQuery({
    queryKey: ['report-best-sellers', dateFrom, dateTo],
    queryFn: () => api.get('/reports/best-sellers', { params: { dateFrom, dateTo } }).then((r) => r.data),
    enabled: !!dateFrom && !!dateTo,
  });

  // API: { top10: [...], bottom10: [...] } each item: { productName, sku, qtySold, revenue }
  const top10 = data?.top10 || [];
  const bottom10 = data?.bottom10 || [];

  if (!dateFrom || !dateTo)
    return <p className="text-gray-500 text-center py-8">Please select a date range.</p>;
  if (isLoading) return <div className="animate-pulse h-64 bg-gray-200 rounded" />;

  function ProductTable({ items, emptyMsg }) {
    if (items.length === 0) return <p className="text-gray-500 text-center py-4">{emptyMsg}</p>;
    return (
      <Table>
        <Thead>
          <Tr>
            <Th>#</Th>
            <Th>Product</Th>
            <Th className="text-right">Qty Sold</Th>
            <Th className="text-right">Revenue</Th>
          </Tr>
        </Thead>
        <tbody>
          {items.map((item, idx) => (
            <Tr key={idx}>
              <Td>{idx + 1}</Td>
              <Td className="font-medium">{item.productName}</Td>
              <Td className="text-right">{item.qtySold} {item.baseUnit}</Td>
              <Td className="text-right">{formatCurrency(item.revenue)}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold text-green-700">Top 10 Best Sellers</h3>
        </CardHeader>
        <CardContent>
          <ProductTable items={top10} emptyMsg="No sales data." />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold text-red-700">Bottom 10 Sellers</h3>
        </CardHeader>
        <CardContent>
          <ProductTable items={bottom10} emptyMsg="No sales data." />
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Supplier Spend ──────────────────────────────────────────────────────────

function SupplierSpend({ dateFrom, dateTo }) {
  const { data, isLoading } = useQuery({
    queryKey: ['report-supplier-spend', dateFrom, dateTo],
    queryFn: () => api.get('/reports/supplier-spend', { params: { dateFrom, dateTo } }).then((r) => r.data),
    enabled: !!dateFrom && !!dateTo,
  });

  // API returns array: [{ supplierName, orderCount, totalSpend }]
  const suppliers = Array.isArray(data) ? data : [];

  if (!dateFrom || !dateTo)
    return <p className="text-gray-500 text-center py-8">Please select a date range.</p>;
  if (isLoading) return <div className="animate-pulse h-64 bg-gray-200 rounded" />;

  return (
    <Card>
      <CardContent>
        {suppliers.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No purchase orders in this period.</p>
        ) : (
          <Table>
            <Thead>
              <Tr>
                <Th>Supplier</Th>
                <Th className="text-right">PO Count</Th>
                <Th className="text-right">Total Spend</Th>
              </Tr>
            </Thead>
            <tbody>
              {suppliers.map((s, idx) => (
                <Tr key={idx}>
                  <Td className="font-medium">{s.supplierName}</Td>
                  <Td className="text-right">{s.orderCount}</Td>
                  <Td className="text-right font-medium">{formatCurrency(Number(s.totalSpend))}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Main Reports Page ───────────────────────────────────────────────────────

export default function Reports() {
  const [activeTab, setActiveTab] = useState('sales');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-4 -mb-px overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-3 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.key
                    ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Date Range */}
      <Card>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <Input label="Date From" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <Input label="Date To" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Tab Content */}
      {activeTab === 'sales' && <SalesReport dateFrom={dateFrom} dateTo={dateTo} />}
      {activeTab === 'profit' && <ProfitLoss dateFrom={dateFrom} dateTo={dateTo} />}
      {activeTab === 'stock' && <StockMovement dateFrom={dateFrom} dateTo={dateTo} />}
      {activeTab === 'bestsellers' && <BestSellers dateFrom={dateFrom} dateTo={dateTo} />}
      {activeTab === 'supplier' && <SupplierSpend dateFrom={dateFrom} dateTo={dateTo} />}
    </div>
  );
}
