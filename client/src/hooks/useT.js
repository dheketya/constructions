import useLangStore from '../stores/langStore';
import { bilingual, t } from '../lib/i18n';

/**
 * Hook for translations.
 *
 * Usage:
 *   const { t, b, mode, subCls } = useT();
 *   t('pos.cart')           -> main language text
 *   b('pos.cart')           -> { main: '...', sub: '...' }
 *   subCls                  -> CSS class for subtitle font ('km-text' or 'en-text')
 */
export default function useT() {
  const { mode } = useLangStore();
  const mainLang = mode === 'km-en' ? 'km' : 'en';
  const subLang = mode === 'km-en' ? 'en' : 'km';

  return {
    mode,
    mainLang,
    subLang,
    // CSS class for subtitle text (uses the opposite font)
    subCls: mode === 'km-en' ? 'en-text' : 'km-text',
    t: (key) => t(key, mainLang),
    ts: (key) => t(key, subLang),
    b: (key) => bilingual(key, mode),
  };
}
