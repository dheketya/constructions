import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Eye, EyeOff } from 'lucide-react';
import useAuthStore from '../stores/authStore';
import useLangStore from '../stores/langStore';
import useSettingsStore from '../stores/settingsStore';
import { bilingual } from '../lib/i18n';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const { login, loading } = useAuthStore();
  const { mode, setMode } = useLangStore();
  const navigate = useNavigate();

  const { systemName, systemSubtitle } = useSettingsStore();
  const b = (key) => bilingual(key, mode);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.error || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[var(--color-primary)] rounded-2xl mb-4">
            <Boxes className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {mode === 'km-en' ? systemName.km : systemName.en}
          </h1>
          <p className="text-sm text-gray-300">
            {mode === 'km-en' ? systemName.en : systemName.km}
          </p>
          <p className="text-gray-400 mt-1">
            {mode === 'km-en' ? systemSubtitle.km : systemSubtitle.en}
          </p>
          <p className="text-xs text-gray-500">
            {mode === 'km-en' ? systemSubtitle.en : systemSubtitle.km}
          </p>
        </div>

        {/* Language toggle */}
        <div className="flex justify-center mb-4">
          <div className="flex bg-white/10 rounded-lg p-0.5">
            <button
              onClick={() => setMode('en-km')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${
                mode === 'en-km'
                  ? 'bg-[var(--color-primary)] text-white shadow-sm'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              EN / ខ្មែរ
            </button>
            <button
              onClick={() => setMode('km-en')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${
                mode === 'km-en'
                  ? 'bg-[var(--color-primary)] text-white shadow-sm'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              ខ្មែរ / EN
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl p-8 space-y-5">
          <div className="text-center">
            <h2 className="text-xl font-semibold">{b('signIn').main}</h2>
            <p className="text-xs text-gray-400">{b('signIn').sub}</p>
          </div>

          <Input
            label={`${b('email').main} / ${b('email').sub}`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@store.com"
            required
          />

          <div className="relative">
            <Input
              label={`${b('password').main} / ${b('password').sub}`}
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <Button type="submit" className="w-full" loading={loading}>
            {loading ? b('signingIn').main : b('signIn').main}
          </Button>
        </form>
      </div>
    </div>
  );
}
