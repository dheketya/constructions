import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Categories from './pages/Categories';
import Inventory from './pages/Inventory';
import POS from './pages/POS';
import Sales from './pages/Sales';
import Customers from './pages/Customers';
import Suppliers from './pages/Suppliers';
import PurchaseOrders from './pages/PurchaseOrders';
import Reports from './pages/Reports';
import UserManagement from './pages/UserManagement';
import Settings from './pages/Settings';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={
              <ProtectedRoute roles={['ADMIN']}><Categories /></ProtectedRoute>
            } />
            <Route path="inventory" element={
              <ProtectedRoute roles={['ADMIN', 'WAREHOUSE']}><Inventory /></ProtectedRoute>
            } />
            <Route path="pos" element={
              <ProtectedRoute roles={['ADMIN', 'CASHIER']}><POS /></ProtectedRoute>
            } />
            <Route path="sales" element={
              <ProtectedRoute roles={['ADMIN', 'CASHIER']}><Sales /></ProtectedRoute>
            } />
            <Route path="customers" element={
              <ProtectedRoute roles={['ADMIN', 'CASHIER']}><Customers /></ProtectedRoute>
            } />
            <Route path="suppliers" element={
              <ProtectedRoute roles={['ADMIN']}><Suppliers /></ProtectedRoute>
            } />
            <Route path="purchase-orders" element={
              <ProtectedRoute roles={['ADMIN', 'WAREHOUSE']}><PurchaseOrders /></ProtectedRoute>
            } />
            <Route path="reports" element={
              <ProtectedRoute roles={['ADMIN']}><Reports /></ProtectedRoute>
            } />
            <Route path="users" element={
              <ProtectedRoute roles={['ADMIN']}><UserManagement /></ProtectedRoute>
            } />
            <Route path="settings" element={
              <ProtectedRoute roles={['ADMIN']}><Settings /></ProtectedRoute>
            } />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
