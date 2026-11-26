import { useTranslation } from 'react-i18next';

export default function LangToggle() {
  const { i18n } = useTranslation();
  const isAr = i18n.language === 'ar';

  return (
    <button
      type="button"
      onClick={() => i18n.changeLanguage(isAr ? 'en' : 'ar')}
      aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
      className="flex items-center gap-1.5 h-9 rounded-full border border-white/10 px-3 text-muted hover:text-ink hover:border-lavender/50 transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/>
        <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
      </svg>
      <span className="text-xs font-medium">{isAr ? 'EN' : 'عربي'}</span>
    </button>
  );
}
