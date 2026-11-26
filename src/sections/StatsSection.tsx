import { useTranslation } from 'react-i18next';
import { Container, HatchBars, Reveal, StatPanel } from '../components/ui';

// Illustrative activity profile across a trading day (GMT): peaks in the London / New York overlap.
const HOURS = ['00', '03', '06', '09', '12', '15', '18', '21'];
const ACTIVITY = [34, 42, 58, 74, 88, 100, 66, 46];
const PEAK = 5;
const SPARK = [12, 14, 13, 17, 16, 19, 18, 22, 21, 24, 23, 27, 26, 29, 31, 30, 34];

/** "Performance overview"-style panel: purple-bordered frame, hatch bar chart + side stat card. */
export default function StatsSection() {
  const { t } = useTranslation();

  return (
    <section id="stats" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <Reveal className="relative rounded-[28px] border border-primary/60 bg-bg p-4 sm:p-6 lg:p-8 shadow-[0_0_80px_-30px_rgba(125,36,241,0.7)]">
          <div className="text-center pt-4 pb-8 sm:pb-10">
            <p className="text-xs sm:text-[13px] text-lavender tracking-[0.18em] rtl:tracking-normal uppercase">{t('home.perf.eyebrow')}</p>
            <h2 className="pg-display mt-3 text-2xl sm:text-4xl text-ink max-w-2xl mx-auto">{t('home.perf.title')}</h2>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <div className="rounded-card border border-line bg-surface/60 p-5 sm:p-6 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                <div>
                  <h3 className="text-sm sm:text-base font-medium text-ink">{t('home.perf.chart_title')}</h3>
                  <p className="text-[11px] sm:text-xs text-muted mt-1">{t('home.perf.chart_note')}</p>
                </div>
                <span className="inline-flex items-center gap-2 text-[11px] text-muted">
                  <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-b from-lavender to-primary" aria-hidden="true" />
                  {t('home.perf.legend')}
                </span>
              </div>
              <HatchBars className="mt-auto" values={ACTIVITY} labels={HOURS} highlight={PEAK}
                ticks={['100%', '75%', '50%', '25%']} ariaLabel={t('home.perf.chart_aria')} />
            </div>

            <StatPanel
              label={t('home.perf.panel_label')}
              value={t('home.perf.panel_value')}
              badge={t('home.perf.panel_badge')}
              spark={SPARK}
              stats={[
                { label: t('home.perf.s_uptime'), value: <span dir="ltr">24/7</span> },
                { label: t('home.perf.s_bots'), value: '3' },
                { label: t('home.perf.s_platforms'), value: <span dir="ltr">MT4/5</span> },
                { label: t('home.perf.s_company'), value: 'UK' },
              ]}
            />
          </div>
          <p className="mt-5 text-center text-[11px] text-muted/70">{t('pricing.disclaimer')}</p>
        </Reveal>
      </Container>
    </section>
  );
}
