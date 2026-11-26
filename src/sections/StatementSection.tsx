import { useTranslation } from 'react-i18next';
import { Container, Reveal } from '../components/ui';

/** Big statement typography on a violet wash, with an inline icon set inside the sentence. */
export default function StatementSection() {
  const { t } = useTranslation();
  const details = [
    { k: t('home.statement.d_founded'), v: '2018' },
    { k: t('home.statement.d_base'), v: t('home.statement.d_base_v') },
    { k: t('home.statement.d_markets'), v: t('home.statement.d_markets_v') },
  ];

  return (
    <section aria-labelledby="pg-statement">
      <div className="pg-violet-wash relative overflow-hidden py-20 sm:py-28">
        <Container>
          <Reveal as="p" className="pg-display text-[1.75rem] min-[420px]:text-3xl sm:text-5xl lg:text-[3.6rem] text-ink max-w-5xl !leading-[1.25]">
            <span id="pg-statement">{t('home.statement.part1')}</span>{' '}
            <span aria-hidden="true"
              className="inline-flex align-middle items-center justify-center w-[1.6em] h-[0.95em] rounded-full bg-gradient-to-r from-primary to-lavender mx-1 shadow-[0_0_30px_rgba(125,36,241,0.6)]">
              <svg viewBox="0 0 24 24" className="w-[0.55em] h-[0.55em]" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17l6-6 4 4 8-8M14 7h7v7" />
              </svg>
            </span>{' '}
            <span className="text-ink/55">{t('home.statement.part2')}</span>
          </Reveal>

          <div className="mt-14 sm:mt-20 grid gap-10 md:grid-cols-2 md:gap-16">
            <Reveal>
              <h3 className="text-lg font-medium text-ink">{t('home.statement.details')}</h3>
              <dl className="mt-4 flex flex-col gap-2.5 text-sm">
                {details.map(d => (
                  <div key={d.k} className="flex gap-2 text-muted">
                    <dt>{d.k}</dt><span aria-hidden="true">—</span><dd className="text-ink/90">{d.v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
            <Reveal delay={100} as="p" className="text-sm sm:text-base text-muted leading-relaxed md:pt-10 max-w-md">
              {t('home.statement.aside')}
            </Reveal>
          </div>
        </Container>
      </div>
    </section>
  );
}
