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
import { Plus, Edit2, KeyRound, Users, Shield } from 'lucide-react';

const roleColors = {
  ADMIN: 'purple',
  CASHIER: 'blue',
  WAREHOUSE: 'green',
};

const emptyUserForm = {
  name: '',
  email: '',
  password: '',
  role: 'CASHIER',
};

export default function UserManagement() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [addForm, setAddForm] = useState(emptyUserForm);
  const [editForm, setEditForm] = useState({ name: '', email: '', role: '', active: true });
  const [newPassword, setNewPassword] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/users').then((res) => res.data),
  });

  const addMutation = useMutation({
    mutationFn: (data) => api.post('/auth/register', data),
    onSuccess: () => {
      toast.success('User created successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowAdd(false);
      setAddForm(emptyUserForm);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create user');
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ id, data }) => api.put(`/users/${id}`, data),
    onSuccess: () => {
      toast.success('User updated successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditingUser(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update user');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, password }) =>
      api.put(`/users/${id}/password`, { password }),
    onSuccess: () => {
      toast.success('Password reset successfully');
      setResetUser(null);
      setNewPassword('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to reset password');
    },
  });

  function openEdit(user) {
    setEditingUser(user);
    setEditForm({
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'CASHIER',
      active: user.active !== false,
    });
  }

  function handleAddSubmit(e) {
    e.preventDefault();
    addMutation.mutate(addForm);
  }

  function handleEditSubmit(e) {
    e.preventDefault();
    editMutation.mutate({ id: editingUser.id, data: editForm });
  }

  function handleResetSubmit(e) {
    e.preventDefault();
    resetPasswordMutation.mutate({ id: resetUser.id, password: newPassword });
  }

  const users = data?.users || data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4" />
          Add User
        </Button>
      </div>

      {/* Users Table */}
      <Card>
        <CardContent>
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-10 bg-gray-200 rounded" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No users found.</p>
            </div>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <tbody>
                {users.map((user) => (
                  <Tr key={user.id}>
                    <Td className="font-medium">{user.name}</Td>
                    <Td>{user.email}</Td>
                    <Td>
                      <Badge color={roleColors[user.role] || 'gray'}>
                        {user.role}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge color={user.active !== false ? 'green' : 'red'}>
                        {user.active !== false ? 'Active' : 'Inactive'}
                      </Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(user)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setResetUser(user);
                            setNewPassword('');
                          }}
                        >
                          <KeyRound className="w-4 h-4 text-yellow-600" />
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

      {/* Add User Modal */}
      <Modal
        open={showAdd}
        onClose={() => {
          setShowAdd(false);
          setAddForm(emptyUserForm);
        }}
        title="Add User"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={addForm.name}
            onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            required
            value={addForm.email}
            onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
          />
          <Input
            label="Password"
            type="password"
            required
            minLength={6}
            value={addForm.password}
            onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
          />
          <Select
            label="Role"
            value={addForm.role}
            onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
          >
            <option value="ADMIN">Admin</option>
            <option value="CASHIER">Cashier</option>
            <option value="WAREHOUSE">Warehouse</option>
          </Select>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setShowAdd(false);
                setAddForm(emptyUserForm);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={addMutation.isPending}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={!!editingUser}
        onClose={() => setEditingUser(null)}
        title="Edit User"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <Input
            label="Name"
            required
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            required
            value={editForm.email}
            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
          />
          <Select
            label="Role"
            value={editForm.role}
            onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
          >
            <option value="ADMIN">Admin</option>
            <option value="CASHIER">Cashier</option>
            <option value="WAREHOUSE">Warehouse</option>
          </Select>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Status</label>
            <label className="inline-flex items-center gap-3 cursor-pointer">
              <div
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  editForm.active ? 'bg-[var(--color-primary)]' : 'bg-gray-300'
                }`}
                onClick={() => setEditForm({ ...editForm, active: !editForm.active })}
              >
                <div
                  className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    editForm.active ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </div>
              <span className="text-sm text-gray-700">
                {editForm.active ? 'Active' : 'Inactive'}
              </span>
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setEditingUser(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={editMutation.isPending}>
              Update User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={!!resetUser}
        onClose={() => {
          setResetUser(null);
          setNewPassword('');
        }}
        title={`Reset Password - ${resetUser?.name || ''}`}
        size="sm"
      >
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password"
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setResetUser(null);
                setNewPassword('');
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={resetPasswordMutation.isPending}>
              Reset Password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
