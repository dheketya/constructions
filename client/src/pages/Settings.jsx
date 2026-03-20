import { useState } from 'react';
import Card, { CardContent } from '../components/ui/Card';
import { Settings as SettingsIcon, Globe, Palette, Type, RotateCcw, Check } from 'lucide-react';
import useT from '../hooks/useT';
import useLangStore from '../stores/langStore';
import useSettingsStore from '../stores/settingsStore';
import toast from 'react-hot-toast';

function SectionTitle({ icon: Icon, title, subtitle, subCls }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon className="w-5 h-5 text-[var(--color-primary)]" />
      <div>
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
        {subtitle && <p className={`text-[10px] text-gray-400 ${subCls || ''}`}>{subtitle}</p>}
      </div>
    </div>
  );
}

function ColorInput({ label, value, onChange }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer p-0.5"
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-700">{label}</p>
        <p className="text-xs text-gray-400 font-mono">{value}</p>
      </div>
    </div>
  );
}

export default function Settings() {
  const { t, b, subCls } = useT();
  const { mode, setMode } = useLangStore();
  const settings = useSettingsStore();

  const [nameEn, setNameEn] = useState(settings.systemName.en);
  const [nameKm, setNameKm] = useState(settings.systemName.km);
  const [subEn, setSubEn] = useState(settings.systemSubtitle.en);
  const [subKm, setSubKm] = useState(settings.systemSubtitle.km);
  const [primary, setPrimary] = useState(settings.primaryColor);
  const [secondary, setSecondary] = useState(settings.secondaryColor);
  const [accent, setAccent] = useState(settings.accentColor);

  const handleSave = () => {
    settings.update({
      systemName: { en: nameEn, km: nameKm },
      systemSubtitle: { en: subEn, km: subKm },
      primaryColor: primary,
      secondaryColor: secondary,
      accentColor: accent,
    });
    toast.success(t('set.saved'));
  };

  const handleReset = () => {
    settings.reset();
    setNameEn('Construction');
    setNameKm('សំណង់');
    setSubEn('Materials Store');
    setSubKm('ហាងសម្ភារៈ');
    setPrimary('#2563eb');
    setSecondary('#64748b');
    setAccent('#1e293b');
    toast.success(t('set.resetDone'));
  };

  // Live preview colors as user picks
  const previewColors = () => {
    settings.update({
      primaryColor: primary,
      secondaryColor: secondary,
      accentColor: accent,
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Language */}
      <Card>
        <CardContent>
          <SectionTitle
            icon={Globe}
            title={b('set.language').main}
            subtitle={b('set.language').sub}
            subCls={subCls}
          />
          <div className="flex gap-2">
            <button
              onClick={() => setMode('en-km')}
              className={`flex-1 py-3 px-4 rounded-lg border-2 transition-all text-sm font-medium ${
                mode === 'en-km'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                  : 'border-gray-200 text-gray-500 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                {mode === 'en-km' && <Check className="w-4 h-4" />}
                <span className="en-text">English</span>
                <span className="text-gray-400">/</span>
                <span className="km-text text-xs">ខ្មែរ</span>
              </div>
            </button>
            <button
              onClick={() => setMode('km-en')}
              className={`flex-1 py-3 px-4 rounded-lg border-2 transition-all text-sm font-medium ${
                mode === 'km-en'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                  : 'border-gray-200 text-gray-500 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                {mode === 'km-en' && <Check className="w-4 h-4" />}
                <span className="km-text">ខ្មែរ</span>
                <span className="text-gray-400">/</span>
                <span className="en-text text-xs">English</span>
              </div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* System Name */}
      <Card>
        <CardContent>
          <SectionTitle
            icon={Type}
            title={b('set.branding').main}
            subtitle={b('set.branding').sub}
            subCls={subCls}
          />
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  {t('set.systemNameEn')}
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm en-text focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  {t('set.systemNameKm')}
                </label>
                <input
                  type="text"
                  value={nameKm}
                  onChange={(e) => setNameKm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm km-text focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  {t('set.subtitleEn')}
                </label>
                <input
                  type="text"
                  value={subEn}
                  onChange={(e) => setSubEn(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm en-text focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  {t('set.subtitleKm')}
                </label>
                <input
                  type="text"
                  value={subKm}
                  onChange={(e) => setSubKm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm km-text focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
                />
              </div>
            </div>

            {/* Preview */}
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-[10px] text-gray-400 mb-1">{t('set.preview')}</p>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: accent }}>
                  <SettingsIcon className="w-4 h-4 text-[var(--color-primary-400)]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {mode === 'km-en' ? nameKm : nameEn}
                  </p>
                  <p className={`text-[10px] text-gray-400 ${subCls}`}>
                    {mode === 'km-en' ? subEn : subKm}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Colors */}
      <Card>
        <CardContent>
          <SectionTitle
            icon={Palette}
            title={b('set.colors').main}
            subtitle={b('set.colors').sub}
            subCls={subCls}
          />
          <div className="space-y-4">
            <ColorInput label={t('set.primaryColor')} value={primary} onChange={(v) => { setPrimary(v); }} />
            <ColorInput label={t('set.secondaryColor')} value={secondary} onChange={(v) => { setSecondary(v); }} />
            <ColorInput label={t('set.accentColor')} value={accent} onChange={(v) => { setAccent(v); }} />

            {/* Color preview bar */}
            <div className="flex gap-1 h-8 rounded-lg overflow-hidden">
              <div className="flex-1" style={{ backgroundColor: primary }} />
              <div className="flex-1" style={{ backgroundColor: secondary }} />
              <div className="flex-1" style={{ backgroundColor: accent }} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={handleReset}
          className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          {t('set.resetDefaults')}
        </button>
        <button
          onClick={handleSave}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white transition-colors"
          style={{ backgroundColor: primary }}
        >
          <Check className="w-4 h-4" />
          {t('save')}
        </button>
      </div>
    </div>
  );
}
