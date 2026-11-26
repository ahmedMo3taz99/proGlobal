import { useTranslation } from 'react-i18next';
import { PillButton } from '../../components/ui';
import { CONTACT_EMAIL } from '../../config/contact';
import { Icon } from './icons';
import { PageHeader, Panel } from './parts';

const WHATSAPP = (import.meta.env.VITE_WHATSAPP ?? '').replace(/[^0-9]/g, '');

export default function SupportPage() {
  const { t } = useTranslation();
  const faqs = [1, 2, 3, 4, 5];

  return (
    <>
      <PageHeader title={t('dashboard.support.title')} sub={t('dashboard.support.sub')} />

      <div className={`grid grid-cols-1 ${WHATSAPP ? 'md:grid-cols-2' : ''} gap-4 sm:gap-5 mb-8 pg-enter-stagger`}>
        {WHATSAPP && (
          <section className="pg-glow-card pg-glow-card--solid p-6 sm:p-7 flex flex-col" aria-labelledby="sup-wa">
            <span className="w-12 h-12 rounded-2xl bg-white/15 text-white flex items-center justify-center"><Icon name="whatsapp" size={24} /></span>
            <h2 id="sup-wa" className="mt-5 text-xl font-medium text-white">{t('dashboard.support.whatsapp')}</h2>
            <p className="mt-1.5 text-sm text-white/85 leading-relaxed">{t('dashboard.support.whatsapp_sub')}</p>
            <p className="mt-3 text-sm text-white font-medium" dir="ltr">+{WHATSAPP}</p>
            <div className="mt-auto pt-6">
              <PillButton href={`https://wa.me/${WHATSAPP}`} target="_blank" variant="light" arrow>{t('dashboard.support.whatsapp_cta')}</PillButton>
            </div>
          </section>
        )}
        <section className="pg-glow-card p-6 sm:p-7 flex flex-col" aria-labelledby="sup-mail">
          <span className="w-12 h-12 rounded-2xl bg-primary/15 text-lavender flex items-center justify-center"><Icon name="mail" size={24} /></span>
          <h2 id="sup-mail" className="mt-5 text-xl font-medium text-ink">{t('dashboard.support.email')}</h2>
          <p className="mt-1.5 text-sm text-muted leading-relaxed">{t('dashboard.support.email_sub')}</p>
          <p className="mt-3 text-sm text-lavender font-medium break-all" dir="ltr">{CONTACT_EMAIL}</p>
          <div className="mt-auto pt-6">
            <PillButton href={`mailto:${CONTACT_EMAIL}`} variant={WHATSAPP ? 'outline' : 'light'} arrow>{t('dashboard.support.email_cta')}</PillButton>
          </div>
        </section>
      </div>
      <p className="-mt-4 mb-8 text-xs text-muted inline-flex items-center gap-1.5"><Icon name="info" size={14} />{t('dashboard.support.include')}</p>

      <Panel title={t('dashboard.support.faq_title')} bodyClass="px-2 sm:px-3 pb-3 pt-2">
        <ul>
          {faqs.map(i => (
            <li key={i} className="border-b border-line last:border-0">
              <details className="pg-faq group">
                <summary className="flex items-center gap-3 cursor-pointer px-3 py-4 rounded-xl text-sm font-medium text-ink hover:text-lavender transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                  <span className="flex-1">{t(`dashboard.support.q${i}`)}</span>
                  <Icon name="chevron" size={16} className="pg-faq-chevron text-muted" />
                </summary>
                <p className="px-3 pb-4 -mt-1 text-sm text-muted leading-relaxed max-w-3xl">{t(`dashboard.support.a${i}`)}</p>
              </details>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
