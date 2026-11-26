import { useTranslation } from 'react-i18next';
import { Container, GlowCard, Reveal, SectionHeading } from '../components/ui';

const cards = [
  { n: '01', key: 'f1', icon: <path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" /> },
  { n: '02', key: 'f2', icon: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3zM9 12l2 2 4-4" /> },
  { n: '03', key: 'f3', icon: <path d="M4 5h16v11H4zM8 20h8M12 16v4M7 12l3-3 2 2 4-4" /> },
];

/** "Why us" — section heading split with a side paragraph, then three numbered glow cards. */
export default function ServicesSection() {
  const { t } = useTranslation();

  return (
    <section id="services" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow={t('home.features.eyebrow')}
          title={t('home.features.title')}
          aside={t('home.features.aside')}
        />

        <div className="mt-10 sm:mt-14 grid gap-4 sm:gap-5 md:grid-cols-3">
          {cards.map((c, i) => (
            <Reveal key={c.key} delay={i * 90} className="h-full">
              <GlowCard number={c.n} as="article" className="h-full p-6 sm:p-7 pt-7 flex flex-col">
                <span className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/25 text-lavender flex items-center justify-center" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{c.icon}</svg>
                </span>
                <h3 className="mt-6 pe-14 text-lg sm:text-xl font-medium text-ink leading-snug">{t(`home.features.${c.key}_title`)}</h3>
                <p className="mt-3 text-sm text-muted leading-relaxed">{t(`home.features.${c.key}_desc`)}</p>
              </GlowCard>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
