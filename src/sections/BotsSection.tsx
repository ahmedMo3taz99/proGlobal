import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import SectionHeader from '../components/SectionHeader';
import BotVisual from '../components/BotVisual';
import { PRODUCTS } from '../data/products';

interface Props { onOpenModal: () => void; }

// Home-page showcase of the three bots. Static prices from src/data/products.ts
// on purpose: no API call here, so the section is identical with the store on or off.
export default function BotsSection({ onOpenModal }: Props) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';

  return (
    <section id="bots" className="bg-[#030303] relative overflow-hidden py-14 px-4 sm:py-20 sm:px-6 md:py-28 md:px-12 scroll-mt-4">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute w-[560px] h-[560px] rounded-full -top-40 start-1/2 -translate-x-1/2 bg-[radial-gradient(circle,rgba(147,51,234,0.07)_0%,transparent_70%)] blur-[60px]" />
      </div>

      <div className="relative max-w-7xl mx-auto">
        <SectionHeader label={t('home_bots.label')} heading={t('home_bots.heading')} sub={t('home_bots.sub')} className="mb-10 sm:mb-14" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {PRODUCTS.map((product, i) => {
            const lowest = Math.min(...product.plans.map(p => p.price));
            const name = isAr ? product.nameAr : product.nameEn;
            return (
              <motion.article key={product.id}
                initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="group flex flex-col bg-[#0D0D0D] border rounded-2xl sm:rounded-3xl overflow-hidden transition-[transform,border-color] duration-500 hover:-translate-y-1"
                style={{ borderColor: product.accentColor + '25', background: `linear-gradient(160deg, ${product.accentColor}0D 0%, #0D0D0D 45%)` }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = product.accentColor + '55')}
                onMouseLeave={e => (e.currentTarget.style.borderColor = product.accentColor + '25')}>

                {/* Chart */}
                <div className="relative h-44 sm:h-48 bg-[#030303] p-3 overflow-hidden" dir="ltr">
                  <div className="absolute inset-0 opacity-30 pointer-events-none"
                    style={{ background: `radial-gradient(circle at 60% 50%, ${product.accentColor}25 0%, transparent 70%)` }} />
                  <BotVisual product={product} height={160} />
                  <span className="absolute top-3 start-3 font-mono text-[9px] px-2 py-1 rounded-md border"
                    style={{ color: product.accentColor, borderColor: product.accentColor + '40', background: product.accentColor + '12' }}>
                    {product.platform}
                  </span>
                  <span className="absolute top-3 end-3 font-mono text-[9px] text-[#F0F0FF]/45 px-2 py-1 rounded-md border border-[#1A1A2E] bg-[#030303]/70">
                    {product.pair.split('·')[0].trim()}
                  </span>
                </div>

                {/* Content */}
                <div className="flex flex-col flex-1 gap-2.5 p-5 sm:p-6">
                  <h3 className="font-display font-extrabold text-lg sm:text-xl text-[#F0F0FF] leading-tight">{name}</h3>
                  <p className="font-body text-xs font-medium" style={{ color: product.accentColor }}>
                    {isAr ? product.taglineAr : product.taglineEn}
                  </p>
                  <p className="font-body text-[#F0F0FF]/45 text-xs leading-relaxed line-clamp-2">
                    {isAr ? product.descAr : product.descEn}
                  </p>

                  <div className="flex items-end justify-between gap-3 pt-2 mt-auto">
                    <div>
                      <p className="font-body text-[9px] text-[#F0F0FF]/30 uppercase tracking-wider rtl:tracking-normal">{t('products.from')}</p>
                      <p className="font-display font-bold text-xl" style={{ color: product.accentColor }}>
                        <span dir="ltr">${lowest.toLocaleString('en-US')}</span>
                        <span className="font-body text-xs font-normal text-[#F0F0FF]/35">{t('products.month')}</span>
                      </p>
                    </div>
                    <span className="font-mono text-[9px] text-[#F0F0FF]/35 text-end">{product.timeframe}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-3">
                    <Link to={`/bots/${product.slug}`}
                      className="inline-flex items-center justify-center rounded-xl py-3 font-body font-bold text-xs sm:text-sm transition-all duration-300 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/60"
                      style={{ background: product.accentColor, color: '#030303' }}
                      aria-label={`${t('home_bots.view')} — ${name}`}>
                      {t('home_bots.view')}
                    </Link>
                    <button type="button" onClick={onOpenModal}
                      className="inline-flex items-center justify-center rounded-xl py-3 font-body font-semibold text-xs sm:text-sm border border-[#1A1A2E] text-[#F0F0FF]/70 hover:text-[#F0F0FF] hover:border-[#9333EA]/50 transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/60">
                      {t('nav.cta')}
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        <div className="mt-10 sm:mt-12 text-center">
          <Link to="/bots" className="inline-flex items-center gap-2 font-body text-sm text-[#F0F0FF]/50 hover:text-[#9333EA] transition-colors">
            {t('home_bots.compare')} <span className="rtl:-scale-x-100 inline-block">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
