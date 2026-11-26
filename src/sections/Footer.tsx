import { CONTACT_EMAIL } from '../config/contact';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import Logo from '../components/Logo';
import SocialLinks from '../components/SocialLinks';
import { Frame, HorizonArc } from '../components/ui';
import { scrollTo } from '../utils/scrollTo';

const platforms = ['MT4', 'MT5', 'TradingView'];

const headingClass = 'text-[13px] font-medium text-ink mb-4';
const linkClass = 'text-[13px] text-muted hover:text-ink transition-colors duration-300';

/** Framed footer with the horizon glow across the top. */
export default function Footer() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const email = CONTACT_EMAIL;
  const phone = import.meta.env.VITE_WHATSAPP as string;
  const reg   = import.meta.env.VITE_COMPANY_REG as string;

  const explore = [
    { label: t('nav.services'), section: 'services' },
    { label: t('nav.products'), to: '/bots' },
    { label: t('nav.tools'), section: 'tools' },
    { label: t('nav.platforms'), section: 'platforms' },
    { label: t('nav.join'), section: 'join' },
  ];

  return (
    <footer>
      <Frame>
        <HorizonArc height="200px" top="80px" width="max(140%, 900px)" className="-mb-16" />

        <div className="relative z-10 mx-auto w-full max-w-site px-5 sm:px-8 lg:px-12 pb-8">
          <div className="grid gap-10 lg:grid-cols-[1.4fr_2fr] lg:gap-16">
            <div>
              <Logo />
              <p className="mt-5 text-[13px] text-muted leading-relaxed max-w-xs">{t('footer.tagline')}</p>
              <div className="mt-5 flex items-center gap-2"><SocialLinks size="sm" /></div>
              {reg && <p className="mt-5 text-[11px] text-muted/50" dir="ltr">Reg. No: {reg} (Companies House)</p>}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
              <nav aria-label={t('home.footer.explore')}>
                <h4 className={headingClass}>{t('home.footer.explore')}</h4>
                <ul className="flex flex-col gap-2.5">
                  {explore.map(item => (
                    <li key={item.label}>
                      {item.to ? (
                        <Link to={item.to} className={linkClass}>{item.label}</Link>
                      ) : (
                        <Link to={`/#${item.section}`} className={linkClass}
                          onClick={e => { if (pathname === '/') { e.preventDefault(); scrollTo(item.section!); } }}>
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>

              <div>
                <h4 className={headingClass}>{t('footer.platforms_col')}</h4>
                <ul className="flex flex-col gap-2.5">
                  {platforms.map(p => <li key={p} className="text-[13px] text-muted" dir="ltr">{p}</li>)}
                </ul>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <h4 className={headingClass}>{t('footer.contact')}</h4>
                <ul className="flex flex-col gap-2.5">
                  <li className="text-[13px] text-muted">London, United Kingdom</li>
                  {phone && (
                    <li><a href={`tel:${phone}`} dir="ltr" className={`${linkClass} !text-lavender hover:!text-light`}>{phone}</a></li>
                  )}
                  <li><a href={`mailto:${email}`} className={`${linkClass} break-all`}>{email}</a></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-line flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p className="text-[11px] text-muted/70 shrink-0">{t('footer.rights')}</p>
            <p className="text-[10px] sm:text-[11px] text-muted/50 leading-relaxed max-w-2xl sm:text-end">{t('footer.disclaimer')}</p>
          </div>
        </div>
      </Frame>
    </footer>
  );
}
