import en from './en';
import km from './km';

const translations = { en, km };

/**
 * Get translation for a key.
 * @param {string} key - Translation key
 * @param {'en'|'km'} lang - Language code
 * @returns {string}
 */
export function t(key, lang = 'en') {
  return translations[lang]?.[key] || translations.en[key] || key;
}

/**
 * Get bilingual text: main + subtitle
 * @param {string} key - Translation key
 * @param {'km-en'|'en-km'} mode - Language mode
 * @returns {{ main: string, sub: string }}
 */
export function bilingual(key, mode = 'en-km') {
  const [mainLang, subLang] = mode === 'km-en' ? ['km', 'en'] : ['en', 'km'];
  return {
    main: t(key, mainLang),
    sub: t(key, subLang),
  };
}
