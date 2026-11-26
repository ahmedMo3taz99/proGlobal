import { useTranslation } from 'react-i18next';
import IsoStack from '../components/IsoStack';
import { Chip, Container, PillButton, Reveal } from '../components/ui';

const features = ['robot_f1', 'robot_f2', 'robot_f3', 'robot_f4', 'robot_f5', 'robot_f6'];

/** "Introducing" feature block: glowing isometric visual on one side, title + text + chips + outline pill. */
export default function ToolsSection() {
  const { t } = useTranslation();

  return (
    <section id="tools" className="scroll-mt-24 py-20 sm:py-28 relative overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none bg-[radial-gradient(45%_55%_at_30%_55%,rgba(125,36,241,0.18),transparent_70%)]" />
      <Container className="relative">
        <Reveal className="text-center">
          <p className="text-xs sm:text-[13px] text-lavender tracking-[0.18em] rtl:tracking-normal uppercase">{t('home.tools.eyebrow')}</p>
          <h2 className="pg-display mt-3 text-3xl sm:text-5xl lg:text-[3.5rem] text-ink max-w-4xl mx-auto">{t('tools.heading')}</h2>
        </Reveal>

        <div className="mt-10 sm:mt-14 grid items-center gap-10 md:grid-cols-2 md:gap-14">
          <Reveal className="mx-auto w-full max-w-[420px]">
            <IsoStack className="block w-full h-auto aspect-[400/360]" />
          </Reveal>

          <Reveal delay={120}>
            <p className="text-sm sm:text-base text-muted leading-relaxed max-w-md">{t('tools.robot_desc')}</p>
            <p className="mt-3 text-sm text-muted/80 leading-relaxed max-w-md">{t('tools.sub')}</p>
            <ul className="mt-7 flex flex-wrap gap-2 max-w-md">
              {features.map((k, i) => (
                <li key={k}><Chip active={i === 0}>{t(`tools.${k}`)}</Chip></li>
              ))}
            </ul>
            <div className="mt-8">
              <PillButton to="/bots" variant="outline" size="md" arrow>{t('home.tools.cta')}</PillButton>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
