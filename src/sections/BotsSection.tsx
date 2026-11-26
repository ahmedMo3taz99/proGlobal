import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import BotVisual from '../components/BotVisual';
import { Arrow, Chip, Container, GlowCard, PillButton, Reveal, SectionHeading } from '../components/ui';
import { PRODUCTS } from '../data/products';

interface Props { onOpenModal: () => void; }

// Staggered heights on desktop, like the reference's stepped cards.
const offset = ['lg:mt-16', 'lg:mt-8', 'lg:mt-0'];

// Home-page showcase of the three bots. Static prices from src/data/products.ts
// on purpose: no API call here, so the section is identical with the store on or off.
export default function BotsSection({ onOpenModal }: Props) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';

  return (
    <section id="bots" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHeading eyebrow={t('home.bots.eyebrow')} title={t('home_bots.heading')} aside={t('home_bots.sub')} />

        <div className="mt-10 sm:mt-14 grid gap-5 md:grid-cols-3 lg:items-start">
          {PRODUCTS.map((product, i) => {
            const lowest = Math.min(...product.plans.map(p => p.price));
            const name = isAr ? product.nameAr : product.nameEn;
            const solid = i === 1;
            return (
              <Reveal key={product.id} delay={i * 100} className={offset[i] ?? ''}>
                <GlowCard as="article" solid={solid} className="p-5 sm:p-6 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg sm:text-xl font-medium text-white leading-tight" dir="ltr">{name}</h3>
                      <p className={`mt-1 text-xs ${solid ? 'text-white/75' : 'text-muted'}`}>{isAr ? product.taglineAr : product.taglineEn}</p>
                    </div>
                    <p className="text-end shrink-0">
                      <span className={`block text-[10px] ${solid ? 'text-white/70' : 'text-muted'}`}>{t('products.from')}</span>
                      <span className="text-lg font-medium text-white"><span dir="ltr">${lowest.toLocaleString('en-US')}</span>
                        <span className={`text-xs font-normal ${solid ? 'text-white/70' : 'text-muted'}`}>{t('products.month')}</span>
                      </span>
                    </p>
                  </div>

                  <div className={`relative mt-5 h-32 rounded-2xl overflow-hidden ${solid ? 'bg-black/25' : 'bg-bg/70 border border-line'}`} dir="ltr">
                    <BotVisual product={product} height={128} />
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2" dir="ltr">
                    <Chip active={!solid} onSolid={solid}>{isAr ? product.strategyAr : product.strategyEn}</Chip>
                    <Chip onSolid={solid}>{product.pair.split('·')[0].trim()}</Chip>
                    <Chip onSolid={solid}>{product.platform}</Chip>
                    <Chip onSolid={solid}>{product.timeframe}</Chip>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-2.5">
                    <PillButton to={`/bots/${product.slug}`} variant={solid ? 'light' : 'primary'} size="md"
                      ariaLabel={`${t('home_bots.view')} — ${name}`}>
                      {t('home_bots.view')}
                    </PillButton>
                    <PillButton onClick={onOpenModal} variant="ghost" size="md" className={solid ? '!text-white !border-white/40 hover:!border-white' : ''}>
                      {t('nav.cta')}
                    </PillButton>
                  </div>
                </GlowCard>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-12 text-center">
          <Link to="/bots" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink transition-colors">
            {t('home_bots.compare')} <Arrow />
          </Link>
        </div>
      </Container>
    </section>
  );
}
