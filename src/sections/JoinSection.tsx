import { CONTACT_EMAIL } from '../config/contact';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import SocialLinks from '../components/SocialLinks';
import { Beams, Frame, PillButton, Reveal } from '../components/ui';

interface Props { onOpenModal: () => void; }

/** Closing call to action: full-bleed, beams from the top; the footer's horizon arc follows right below. */
export default function JoinSection({ onOpenModal }: Props) {
  const { t } = useTranslation();
  const email = CONTACT_EMAIL;
  const reg = import.meta.env.VITE_COMPANY_REG as string;
  const trustItems = ['UK Registered', reg, email].filter(Boolean);

  return (
    <section id="join" className="scroll-mt-24 pt-10 sm:pt-16">
      <Frame className="text-center">
        <Beams className="opacity-70" />
        {/* Soften the beams' top edge: mid-page there is no frame edge for them to start from. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-bg to-transparent z-[1] pointer-events-none" />
        <Reveal className="relative z-10 px-5 sm:px-8 pt-20 sm:pt-28 pb-16 sm:pb-20 flex flex-col items-center">
          <p className="text-xs sm:text-[13px] text-lavender tracking-[0.18em] rtl:tracking-normal uppercase">{t('join.label')}</p>
          <h2 className="pg-display mt-4 text-3xl sm:text-5xl lg:text-6xl text-ink max-w-3xl">{t('join.heading')}</h2>
          <p className="mt-5 text-sm sm:text-base text-muted leading-relaxed max-w-xl">{t('join.sub')}</p>
          <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <PillButton variant="light" size="lg" onClick={onOpenModal}>{t('home.join.cta')}</PillButton>
            <PillButton variant="outline" size="lg" href={`mailto:${email}`}>{t('join.cta_secondary')}</PillButton>
          </div>
          <div className="mt-8 flex items-center justify-center gap-2"><SocialLinks /></div>
          <p className="mt-6 text-[10px] sm:text-[11px] text-muted/60 flex flex-col sm:flex-row items-center gap-1 sm:gap-2" dir="ltr">
            {trustItems.map((item, i) => (
              <Fragment key={item}>
                {i > 0 && <span className="hidden sm:inline" aria-hidden="true">·</span>}
                <span>{item}</span>
              </Fragment>
            ))}
          </p>
        </Reveal>
      </Frame>
    </section>
  );
}
