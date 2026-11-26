import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import BotImage from '../components/BotImage';
import { Arrow, Beams, Chip, Container, Frame, GlowCard, PillButton, SectionHeading } from '../components/ui';
import { PRODUCTS } from '../data/products';
import { useCatalog } from '../lib/catalog';

interface Props { onOpenModal: () => void; }

/** /bots — the three bots as numbered glow cards, live prices once the API catalog is in. */
export default function ProductsPage({ onOpenModal }: Props) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const catalog = useCatalog();

  return (
    <>
      <Frame as="section" className="pt-32 sm:pt-40 pb-12 sm:pb-16">
        <Beams />
        <Container className="relative z-10">
          <SectionHeading level="h1" eyebrow={t('products.label')} title={t('products.heading')} aside={t('products.sub')} />
        </Container>
      </Frame>

      <Container className="pb-20 sm:pb-28">
        <ul className="pg-enter-stagger grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((product, i) => {
            // Live prices once the API catalog is in; the static ones until then.
            const live = catalog.status === 'ready' ? catalog.bots.get(product.slug) : undefined;
            const lowest = Math.min(...(live ? live.plans.map(p => p.price) : product.plans.map(p => p.price)));
            const name = isAr ? product.nameAr : product.nameEn;
            return (
              <li key={product.id} className="flex">
                <GlowCard as="article" className="group flex flex-col w-full p-2.5 sm:p-3">
                  <BotImage product={product} className="rounded-[14px]" />

                  <div className="flex flex-col flex-1 px-2.5 sm:px-3 pt-5 pb-3">
                    <div className="flex items-start justify-between gap-4">
                      <h2 className="text-xl font-medium text-ink leading-tight">
                        {/* Stretched link: the whole card is the click target, one tab stop. */}
                        <Link to={`/bots/${product.slug}`}
                          className="after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-lavender">
                          {name}
                        </Link>
                      </h2>
                      <span aria-hidden="true" className="text-[2rem] leading-none font-medium tabular-nums text-lavender">0{i + 1}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-lavender/90">{isAr ? product.taglineAr : product.taglineEn}</p>
                    <p className="mt-3 text-sm text-muted leading-relaxed line-clamp-2">{isAr ? product.descAr : product.descEn}</p>

                    <div className="mt-5 mb-6 flex flex-wrap gap-2">
                      <Chip active>{isAr ? product.strategyAr : product.strategyEn}</Chip>
                      <Chip>{product.pair.split('·')[0].trim()}</Chip>
                      <Chip>{product.platform}</Chip>
                      <Chip>{product.timeframe}</Chip>
                    </div>

                    <div className="mt-auto pt-5 flex items-end justify-between gap-3 border-t border-line">
                      <p>
                        <span className="block text-[11px] text-muted">{t('products.from')}</span>
                        <span className="text-2xl font-medium text-ink"><span dir="ltr">${lowest.toLocaleString('en-US')}</span>
                          <span className="text-xs font-normal text-muted">{t('products.month')}</span>
                        </span>
                      </p>
                      <span aria-hidden="true"
                        className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center text-ink transition-colors duration-300 group-hover:bg-light group-hover:text-[#17131F] group-hover:border-light">
                        <Arrow />
                      </span>
                    </div>
                  </div>
                </GlowCard>
              </li>
            );
          })}
        </ul>

        <div className="relative mt-16 sm:mt-24 rounded-frame border border-line overflow-hidden px-6 py-12 sm:py-14 text-center pg-violet-wash">
          <p className="pg-display text-2xl sm:text-3xl text-ink max-w-xl mx-auto">{t('products.cant_decide')}</p>
          <div className="mt-7 flex justify-center">
            <PillButton variant="light" size="lg" onClick={onOpenModal}>{t('nav.cta')}</PillButton>
          </div>
        </div>
      </Container>
    </>
  );
}
