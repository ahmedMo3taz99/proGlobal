// Dashboard strings live in their own files so they ship with the dashboard
// chunk, not with the home page entry. They are merged under `dashboard.*`.
import i18n from '../../i18n';
import en from '../../locales/dashboard/en.json';
import ar from '../../locales/dashboard/ar.json';

i18n.addResourceBundle('en', 'translation', { dashboard: en }, true, true);
i18n.addResourceBundle('ar', 'translation', { dashboard: ar }, true, true);
