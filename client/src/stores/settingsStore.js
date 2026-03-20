import { create } from 'zustand';

const DEFAULTS = {
  systemName: { en: 'Construction', km: 'សំណង់' },
  systemSubtitle: { en: 'Materials Store', km: 'ហាងសម្ភារៈ' },
  primaryColor: '#2563eb',
  secondaryColor: '#64748b',
  accentColor: '#1e293b',
};

function loadSettings() {
  try {
    const saved = localStorage.getItem('systemSettings');
    return saved ? { ...DEFAULTS, ...JSON.parse(saved) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

function hexToRgb(hex) {
  const num = parseInt(hex.replace('#', ''), 16);
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
}

function darken(hex, percent) {
  const [r, g, b] = hexToRgb(hex);
  const f = 1 - percent / 100;
  return rgbToHex(Math.round(r * f), Math.round(g * f), Math.round(b * f));
}

function lighten(hex, percent) {
  const [r, g, b] = hexToRgb(hex);
  const f = percent / 100;
  return rgbToHex(
    Math.round(r + (255 - r) * f),
    Math.round(g + (255 - g) * f),
    Math.round(b + (255 - b) * f)
  );
}

function rgbToHex(r, g, b) {
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function applyColors(settings) {
  const root = document.documentElement;
  const p = settings.primaryColor;
  const [pr, pg, pb] = hexToRgb(p);

  root.style.setProperty('--color-primary', p);
  root.style.setProperty('--color-primary-rgb', `${pr}, ${pg}, ${pb}`);
  root.style.setProperty('--color-primary-dark', darken(p, 15));
  root.style.setProperty('--color-primary-light', lighten(p, 90));
  root.style.setProperty('--color-primary-200', lighten(p, 70));
  root.style.setProperty('--color-primary-400', lighten(p, 30));
  root.style.setProperty('--color-secondary', settings.secondaryColor);
  root.style.setProperty('--color-sidebar', settings.accentColor);
}

const initial = loadSettings();
applyColors(initial);

const useSettingsStore = create((set, get) => ({
  ...initial,

  update: (partial) => {
    const next = { ...get(), ...partial };
    const { systemName, systemSubtitle, primaryColor, secondaryColor, accentColor } = next;
    const toSave = { systemName, systemSubtitle, primaryColor, secondaryColor, accentColor };
    localStorage.setItem('systemSettings', JSON.stringify(toSave));
    applyColors(next);
    set(partial);
  },

  reset: () => {
    localStorage.removeItem('systemSettings');
    applyColors(DEFAULTS);
    set({ ...DEFAULTS });
  },
}));

export default useSettingsStore;
