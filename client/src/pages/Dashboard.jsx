import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import Card, { CardContent } from '../components/ui/Card';
import {
  Package, ShoppingCart, Users, AlertTriangle, TrendingUp,
  DollarSign, FileText,
} from 'lucide-react';
import { format } from 'date-fns';
import { formatCurrency } from '../lib/currency';
import useT from '../hooks/useT';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Cell,
} from 'recharts';

const COLORS = ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];

function StatCard({ icon: Icon, label, labelSub, subCls, value, subtitle, color, iconBg }) {
  return (
    <Card>
      <CardContent>
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
            {labelSub && <p className={`text-[10px] text-gray-400 -mt-0.5 ${subCls || ''}`}>{labelSub}</p>}
            <p className="mt-1 text-xl font-bold text-gray-900 truncate">{value}</p>
            {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
          </div>
          <div className={`p-2.5 rounded-xl ${iconBg}`}>
            <Icon className={`w-5 h-5 ${color}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SkeletonCard() {
  return (
    <Card>
      <CardContent>
        <div className="animate-pulse flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-3 w-20 bg-gray-200 rounded" />
            <div className="h-6 w-28 bg-gray-200 rounded" />
          </div>
          <div className="h-10 w-10 bg-gray-200 rounded-xl" />
        </div>
      </CardContent>
    </Card>
  );
}

function SectionTitle({ icon: Icon, iconColor, main, sub, subCls }) {
  return (
    <h2 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
      <Icon className={`w-4 h-4 ${iconColor}`} />
      <span>{main}</span>
      <span className={`text-[10px] text-gray-400 font-normal ${subCls || ''}`}>{sub}</span>
    </h2>
  );
}

export default function Dashboard() {
  const { t, b, subCls } = useT();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/reports/dashboard').then((res) => res.data),
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(2)].map((_, i) => (
            <Card key={i}><CardContent><div className="animate-pulse h-64 bg-gray-200 rounded" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent>
          <div className="text-center py-12 text-gray-500">
            <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-red-400" />
            <p className="text-lg font-medium">{t('dash.failedLoad')}</p>
            <p className="text-sm mt-1">{t('dash.tryRefresh')}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const {
    todaySales = 0,
    todayTransactions = 0,
    lowStockCount = 0,
    lowStockItems = [],
    totalProducts = 0,
    totalCustomers = 0,
    unpaidInvoices = { count: 0, totalDue: 0 },
    monthlySales = [],
    topProducts = [],
    recentSales = [],
  } = data || {};

  const statusLabels = {
    INVOICE: t('sales.unpaid'),
    COMPLETED: t('sales.completed'),
    SALES_ORDER: 'Processing',
  };

  return (
    <div className="space-y-5">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={DollarSign}
          label={b('dash.todaySales').main}
          labelSub={b('dash.todaySales').sub} subCls={subCls}
          value={formatCurrency(todaySales)}
          subtitle={`${todayTransactions} ${todayTransactions !== 1 ? t('dash.transactions') : t('dash.transaction')}`}
          color="text-green-600"
          iconBg="bg-green-50"
        />
        <StatCard
          icon={Users}
          label={b('dash.customers').main}
          labelSub={b('dash.customers').sub} subCls={subCls}
          value={totalCustomers}
          color="text-[var(--color-primary)]"
          iconBg="bg-[var(--color-primary-light)]"
        />
        <StatCard
          icon={FileText}
          label={b('dash.unpaidInvoices').main}
          labelSub={b('dash.unpaidInvoices').sub} subCls={subCls}
          value={unpaidInvoices.count}
          subtitle={unpaidInvoices.totalDue > 0 ? `${formatCurrency(unpaidInvoices.totalDue)} ${t('dash.due')}` : t('dash.allSettled')}
          color={unpaidInvoices.count > 0 ? 'text-amber-600' : 'text-gray-400'}
          iconBg={unpaidInvoices.count > 0 ? 'bg-amber-50' : 'bg-gray-50'}
        />
        <StatCard
          icon={AlertTriangle}
          label={b('dash.lowStock').main}
          labelSub={b('dash.lowStock').sub} subCls={subCls}
          value={lowStockCount}
          subtitle={`${t('of')} ${totalProducts} ${t('dash.products')}`}
          color={lowStockCount > 0 ? 'text-red-600' : 'text-gray-400'}
          iconBg={lowStockCount > 0 ? 'bg-red-50' : 'bg-gray-50'}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent>
            <SectionTitle icon={TrendingUp} iconColor="text-[var(--color-primary)]" main={b('dash.monthlySales').main} sub={b('dash.monthlySales').sub} subCls={subCls} />
            {monthlySales.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={monthlySales} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(value, name) => [
                      name === 'total' ? formatCurrency(value) : value,
                      name === 'total' ? t('rep.revenue') : t('dash.transactions'),
                    ]}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: 12 }}
                  />
                  <Line type="monotone" dataKey="total" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4, fill: '#2563eb' }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-60 text-gray-400 text-sm">{t('dash.noSalesData')}</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <SectionTitle icon={Package} iconColor="text-[var(--color-primary)]" main={b('dash.topProducts').main} sub={b('dash.topProducts').sub} subCls={subCls} />
            {topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={topProducts.map((p) => ({ name: p.productName, revenue: p.revenue }))}
                  margin={{ top: 5, right: 10, left: 0, bottom: 50 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v.toLocaleString()}`} />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), t('rep.revenue')]}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: 12 }}
                  />
                  <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                    {topProducts.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-60 text-gray-400 text-sm">{t('dash.noProductData')}</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent>
            <SectionTitle icon={ShoppingCart} iconColor="text-green-500" main={b('dash.recentSales').main} sub={b('dash.recentSales').sub} subCls={subCls} />
            {recentSales.length > 0 ? (
              <div className="space-y-2">
                {recentSales.map((sale) => (
                  <div key={sale.id} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">#{sale.invoiceNo}</p>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                          sale.status === 'INVOICE' ? 'bg-yellow-100 text-yellow-800'
                          : sale.status === 'COMPLETED' ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-600'
                        }`}>
                          {statusLabels[sale.status] || sale.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {sale.customerName || t('sales.walkin')} &middot; {format(new Date(sale.createdAt), 'MMM d, h:mm a')}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-gray-900 ml-3 flex-shrink-0">{formatCurrency(sale.totalAmount)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-40 text-gray-400 text-sm">{t('dash.noSalesYet')}</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <SectionTitle
              icon={AlertTriangle}
              iconColor={lowStockItems.length > 0 ? 'text-amber-500' : 'text-gray-400'}
              main={b('dash.lowStockAlerts').main}
              sub={b('dash.lowStockAlerts').sub}
              subCls={subCls}
            />
            {lowStockItems.length > 0 ? (
              <div className="space-y-1.5">
                {lowStockItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                      <p className="text-xs text-gray-400">{item.sku}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                      <span className={`text-sm font-bold ${item.currentStock === 0 ? 'text-red-600' : 'text-amber-600'}`}>
                        {item.currentStock}
                      </span>
                      <span className="text-xs text-gray-400">/ {item.reorderLevel} {item.baseUnit}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        item.currentStock === 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {item.currentStock === 0 ? t('prod.out') : t('prod.low')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-40 text-gray-400 text-sm">{t('dash.allWellStocked')}</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
