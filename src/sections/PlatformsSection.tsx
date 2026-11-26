import { useTranslation } from 'react-i18next';
import { Container, SectionHeading, useReveal } from '../components/ui';

const STEPS = ['s1', 's2', 's3', 's4'];
const HEIGHTS = ['h-40', 'h-52', 'h-64', 'h-[19rem]'];

/** How it works: stepped vertical bars with labels (purple / light), mirrors in RTL. */
export default function PlatformsSection() {
  const { t } = useTranslation();
  const ref = useReveal<HTMLOListElement>();

  return (
    <section id="platforms" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHeading eyebrow={t('home.steps.eyebrow')} title={t('home.steps.title')} aside={t('platforms.label')} />

        <ol ref={ref} className="mt-12 sm:mt-16 grid gap-3 md:grid-cols-4 md:items-end md:gap-4">
          {STEPS.map((k, i) => {
            const purple = i % 2 === 0;
            return (
              <li key={k} className="relative flex md:flex-col gap-4 md:gap-0">
                {/* Label tab */}
                <div className={`order-2 md:order-none relative z-10 flex-1 md:flex-none rounded-xl px-4 py-3 border md:text-center ${
                  purple ? 'bg-primary border-lavender/70 text-white shadow-[0_0_30px_-6px_rgba(125,36,241,0.9)]' : 'bg-light border-white text-[#17131F]'}`}>
                  <span className="block text-[11px] opacity-70 tabular-nums" dir="ltr">0{i + 1}</span>
                  <span className="block text-sm sm:text-base font-medium">{t(`home.steps.${k}`)}</span>
                  <span className="block md:hidden mt-1 text-xs opacity-75">{t(`home.steps.${k}_desc`)}</span>
                </div>
                {/* Bar */}
                <div aria-hidden="true"
                  className={`pg-bar order-1 md:order-none shrink-0 w-3 md:w-auto md:mx-1.5 rounded-b-xl md:-mt-px ${HEIGHTS[i]} max-md:!h-auto max-md:rounded-full ${
                    purple
                      ? 'bg-gradient-to-b from-primary/70 via-primary/25 to-transparent border-x border-primary/40'
                      : 'bg-gradient-to-b from-light/25 via-light/[0.07] to-transparent border-x border-white/20'}`}
                  style={{ ['--d' as string]: `${i * 120}ms` }}>
                  <p className="hidden md:block px-4 pt-5 text-xs text-ink/70 leading-relaxed">{t(`home.steps.${k}_desc`)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
