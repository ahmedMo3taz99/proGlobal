import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import ar from './locales/ar.json';

const LANG_KEY = 'pg_lang';

// Remember the visitor's language so it survives the round-trip to the payment gateway.
function savedLang(): 'ar' | 'en' {
  try { return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ar'; } catch { return 'ar'; }
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: savedLang(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', lng => {
  try { localStorage.setItem(LANG_KEY, lng); } catch { /* ignore */ }
});

export default i18n;
