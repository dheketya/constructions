import { create } from 'zustand';

// Apply font class to body element
function applyFontClass(mode) {
  const body = document.body;
  body.classList.remove('font-en', 'font-km');
  body.classList.add(mode === 'km-en' ? 'font-km' : 'font-en');
}

// Initialize on load
const initialMode = localStorage.getItem('langMode') || 'en-km';
applyFontClass(initialMode);

const useLangStore = create((set) => ({
  // 'en-km' = English main, Khmer subtitle
  // 'km-en' = Khmer main, English subtitle
  mode: initialMode,

  setMode: (mode) => {
    localStorage.setItem('langMode', mode);
    applyFontClass(mode);
    set({ mode });
  },

  toggle: () => {
    set((state) => {
      const newMode = state.mode === 'en-km' ? 'km-en' : 'en-km';
      localStorage.setItem('langMode', newMode);
      applyFontClass(newMode);
      return { mode: newMode };
    });
  },
}));

export default useLangStore;
