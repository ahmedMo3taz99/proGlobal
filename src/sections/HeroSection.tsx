import { useTranslation } from 'react-i18next';
import { Beams, Frame, HorizonArc, PillButton } from '../components/ui';
import { scrollTo } from '../utils/scrollTo';

interface Props { onOpenModal: () => void; }

const rise = (ms: number) => ({ ['--d' as string]: `${ms}ms` });

/* Monochrome marks for the trust strip — our own simple glyphs, no third-party logos. */
function MarkCandles() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M6 3v4M6 15v6M12 2v6M12 16v6M18 5v3M18 14v5" />
      <rect x="4" y="7" width="4" height="8" rx="1" /><rect x="10" y="8" width="4" height="8" rx="1" /><rect x="16" y="8" width="4" height="6" rx="1" />
    </svg>
  );
}
function MarkCoin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 18h7l1.5-5h-7L3 18zM13 18h8l-1.5-5h-7L13 18zM8 11h8l-1.5-5h-5L8 11z" />
    </svg>
  );
}
function MarkFx() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h13l-3-3M20 16H7l3 3" />
    </svg>
  );
}

export default function HeroSection({ onOpenModal }: Props) {
  const { t } = useTranslation();

  const marks = [
    { icon: <MarkCandles />, name: 'MetaTrader 4', sub: 'MT4' },
    { icon: <MarkCandles />, name: 'MetaTrader 5', sub: 'MT5' },
    { icon: <MarkCoin />, name: 'XAU/USD', sub: t('home.hero.mark_gold'), bright: true },
    { icon: <MarkFx />, name: 'EUR · GBP · JPY', sub: t('home.hero.mark_forex') },
  ];

  return (
    <section id="home">
      <Frame className="pg-hero-h flex flex-col">
        <Beams />

        <div className="relative z-10 flex-1 px-5 sm:px-8 pt-32 sm:pt-36 text-center flex flex-col items-center justify-center">
          <p className="pg-rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-[11px] sm:text-xs text-muted max-w-full" style={rise(0)}>
            <span className="w-1.5 h-1.5 rounded-full bg-lavender shadow-[0_0_8px_2px_rgba(165,124,251,0.6)]" aria-hidden="true" />
            <span className="truncate">{t('hero.badge')}</span>
          </p>

          <h1 className="pg-rise pg-display mt-6 text-[2.6rem] leading-[1.05] min-[420px]:text-5xl sm:text-6xl lg:text-[5.25rem] text-ink max-w-5xl" style={rise(80)}>
            {t('hero.headline1')}{' '}
            <span className="bg-gradient-to-b from-light via-light to-lavender bg-clip-text text-transparent">{t('hero.headline2')}</span>
          </h1>

          <p className="pg-rise mt-5 sm:mt-6 text-sm sm:text-base lg:text-lg text-muted leading-relaxed max-w-xl" style={rise(160)}>
            {t('hero.sub')}
          </p>
        </div>

        <div className="pg-rise relative mt-6 sm:mt-10" style={rise(260)}>
          <HorizonArc height="240px" top="64px" width="max(150%, 980px)">
            <div className="flex items-center gap-3">
              <PillButton variant="light" size="lg" onClick={onOpenModal}>{t('home.hero.cta')}</PillButton>
              <PillButton variant="ghost" size="lg" onClick={() => scrollTo('bots')} className="hidden sm:inline-flex bg-bg/40 backdrop-blur" arrow>
                {t('home.hero.secondary')}
              </PillButton>
            </div>
          </HorizonArc>

          {/* Trust strip */}
          <div className="relative z-10 -mt-14 sm:-mt-10 px-5 pb-10 sm:pb-12">
            <p className="text-center text-[11px] sm:text-xs text-muted/70 mb-5">{t('home.hero.trust_label')}</p>
            <ul className="mx-auto max-w-4xl grid grid-cols-2 sm:flex sm:flex-wrap sm:justify-center gap-x-6 gap-y-5 sm:gap-x-12">
              {marks.map(m => (
                <li key={m.name}
                  className={`flex items-center justify-center gap-2.5 transition-colors duration-300 ${m.bright ? 'text-light/85' : 'text-muted/55 hover:text-muted'}`}>
                  {m.icon}
                  <span className="flex flex-col leading-tight text-start">
                    <span className="text-sm font-medium" dir="ltr">{m.name}</span>
                    <span className="text-[10px] opacity-75">{m.sub}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Frame>
    </section>
  );
}
