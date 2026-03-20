import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, ShoppingCart, Truck, BarChart3,
  Users, Settings, LogOut, Menu, X, Boxes,
  UserCircle, ClipboardList, FolderOpen, Warehouse,
  ChevronsLeft, ChevronsRight, SlidersHorizontal,
} from 'lucide-react';
import useAuthStore from '../stores/authStore';
import useLangStore from '../stores/langStore';
import useT from '../hooks/useT';
import useSettingsStore from '../stores/settingsStore';

const navGroups = [
  {
    labelKey: null,
    items: [
      { key: 'nav.dashboard', href: '/', icon: LayoutDashboard, roles: ['ADMIN', 'CASHIER', 'WAREHOUSE'] },
    ],
  },
  {
    labelKey: 'nav.sales',
    items: [
      { key: 'nav.pos', href: '/pos', icon: ShoppingCart, roles: ['ADMIN', 'CASHIER'] },
      { key: 'nav.salesHistory', href: '/sales', icon: ClipboardList, roles: ['ADMIN', 'CASHIER'] },
      { key: 'nav.customers', href: '/customers', icon: Users, roles: ['ADMIN', 'CASHIER'] },
    ],
  },
  {
    labelKey: 'nav.purchasing',
    items: [
      { key: 'nav.suppliers', href: '/suppliers', icon: Truck, roles: ['ADMIN'] },
      { key: 'nav.purchaseOrders', href: '/purchase-orders', icon: ClipboardList, roles: ['ADMIN', 'WAREHOUSE'] },
    ],
  },
  {
    labelKey: 'nav.inventory',
    items: [
      { key: 'nav.products', href: '/products', icon: Package, roles: ['ADMIN', 'CASHIER', 'WAREHOUSE'] },
      { key: 'nav.categories', href: '/categories', icon: FolderOpen, roles: ['ADMIN'] },
      { key: 'nav.stockManagement', href: '/inventory', icon: Warehouse, roles: ['ADMIN', 'WAREHOUSE'] },
    ],
  },
  {
    labelKey: 'nav.admin',
    items: [
      { key: 'nav.reports', href: '/reports', icon: BarChart3, roles: ['ADMIN'] },
      { key: 'nav.userManagement', href: '/users', icon: Settings, roles: ['ADMIN'] },
      { key: 'nav.settings', href: '/settings', icon: SlidersHorizontal, roles: ['ADMIN'] },
    ],
  },
];

const allNavItems = navGroups.flatMap(g => g.items);

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebarCollapsed') === 'true');
  const { user, logout } = useAuthStore();
  const { setMode } = useLangStore();
  const { b, subCls, mode } = useT();
  const { systemName, systemSubtitle } = useSettingsStore();
  const location = useLocation();
  const navigate = useNavigate();

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('sidebarCollapsed', String(next));
  };

  const filteredGroups = navGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => item.roles.includes(user?.role)),
    }))
    .filter(group => group.items.length > 0);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const currentNavItem = allNavItems.find(n =>
    n.href === location.pathname ||
    (n.href !== '/' && location.pathname.startsWith(n.href))
  );
  const pageTitle = currentNavItem ? b(currentNavItem.key) : b('nav.dashboard');

  const sidebarW = collapsed ? 'w-[68px]' : 'w-64';

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-40 ${sidebarW} bg-[var(--color-sidebar)] text-white transform transition-all duration-200 lg:translate-x-0 flex flex-col ${sidebarOpen ? 'translate-x-0 !w-64' : '-translate-x-full'}`}>
        {/* Logo */}
        <div className="flex items-center gap-3 h-14 px-3 border-b border-white/10 flex-shrink-0">
          <Boxes className="w-7 h-7 text-[var(--color-primary-400)] shrink-0" />
          {(!collapsed || sidebarOpen) && (
            <div className="min-w-0">
              <h1 className="text-sm font-bold leading-tight truncate">
                {mode === 'km-en' ? systemName.km : systemName.en}
              </h1>
              <p className={`text-[10px] text-gray-400 truncate ${subCls}`}>
                {mode === 'km-en' ? systemSubtitle.en : systemSubtitle.km}
              </p>
            </div>
          )}
          <button className="ml-auto lg:hidden shrink-0" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language toggle — hidden when collapsed on desktop */}
        {(!collapsed || sidebarOpen) && (
          <div className="px-2 pt-2 pb-1 flex-shrink-0">
            <div className="flex bg-white/5 rounded-lg p-0.5">
              <button
                onClick={() => setMode('en-km')}
                className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-all ${
                  mode === 'en-km'
                    ? 'bg-[var(--color-primary)] text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <span className="en-text">EN</span> / <span className="km-text">ខ្មែរ</span>
              </button>
              <button
                onClick={() => setMode('km-en')}
                className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-all ${
                  mode === 'km-en'
                    ? 'bg-[var(--color-primary)] text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <span className="km-text">ខ្មែរ</span> / <span className="en-text">EN</span>
              </button>
            </div>
          </div>
        )}

        {/* Nav — scrollable */}
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto overflow-x-hidden scrollbar-thin">
          {filteredGroups.map((group, gi) => {
            const groupLabel = group.labelKey ? b(group.labelKey) : null;
            return (
              <div key={gi}>
                {groupLabel && (!collapsed || sidebarOpen) && (
                  <div className="px-2 pt-3 pb-0.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{groupLabel.main}</p>
                    <p className={`text-[9px] text-gray-600 -mt-0.5 ${subCls}`}>{groupLabel.sub}</p>
                  </div>
                )}
                {groupLabel && collapsed && !sidebarOpen && (
                  <div className="mx-2 mt-3 mb-1 border-t border-white/10" />
                )}
                {group.items.map((item) => {
                  const active = location.pathname === item.href ||
                    (item.href !== '/' && location.pathname.startsWith(item.href));
                  const label = b(item.key);
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      onClick={() => setSidebarOpen(false)}
                      title={collapsed && !sidebarOpen ? label.main : undefined}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors ${
                        active
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'text-gray-300 hover:bg-white/10 hover:text-white'
                      } ${collapsed && !sidebarOpen ? 'justify-center' : ''}`}
                    >
                      <item.icon className="w-5 h-5 shrink-0" />
                      {(!collapsed || sidebarOpen) && (
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] leading-tight truncate">{label.main}</p>
                          <p className={`text-[10px] leading-tight truncate ${subCls} ${active ? 'text-[var(--color-primary-200)]' : 'text-gray-500'}`}>{label.sub}</p>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom: User + Collapse toggle */}
        <div className="border-t border-white/10 flex-shrink-0">
          {/* User info */}
          <div className={`flex items-center gap-2.5 px-3 py-2 ${collapsed && !sidebarOpen ? 'justify-center' : ''}`}>
            <UserCircle className="w-7 h-7 text-gray-400 shrink-0" />
            {(!collapsed || sidebarOpen) && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.name}</p>
                <p className="text-[10px] text-gray-400">{user?.role}</p>
              </div>
            )}
          </div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            title={collapsed && !sidebarOpen ? b('logout').main : undefined}
            className={`flex items-center gap-2.5 w-full px-3 py-2 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors ${collapsed && !sidebarOpen ? 'justify-center' : ''}`}
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {(!collapsed || sidebarOpen) && (
              <span>{b('logout').main}</span>
            )}
          </button>

          {/* Collapse toggle — desktop only */}
          <button
            onClick={toggleCollapse}
            className="hidden lg:flex items-center justify-center w-full py-2 text-gray-500 hover:text-white hover:bg-white/5 transition-colors border-t border-white/10"
          >
            {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center h-14 px-4 bg-white border-b border-gray-200 shrink-0">
          <button className="lg:hidden mr-3" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-6 h-6" />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-gray-800 leading-tight">{pageTitle.main}</h2>
            <p className={`text-[11px] text-gray-400 leading-tight -mt-0.5 ${subCls}`}>{pageTitle.sub}</p>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
