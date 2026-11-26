import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BotImage from '../../components/BotImage';
import { StatusPill } from '../../components/store/ui';
import type { Catalog } from '../../lib/catalog';
import { date } from '../../lib/format';
import type { Lang } from '../../lib/types';
import { Icon } from './icons';
import { describePackage, type SubRow } from './model';
import { DaysRing, PeriodBar } from './parts';

/** Subscription tile: bot shot, plan, status, days-left ring, period bar, renew / details. */
export default function SubscriptionCard({ row, bots, onDetails, detailsHref }: {
  row: SubRow; bots: Catalog | null; onDetails?: () => void; detailsHref?: string;
}) {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const info = describePackage(bots, row.packageId, row.categoryName, row.time, t, lang);
  const name = info.name || t('dashboard.bots.subscription');
  const left = row.daysLeft ?? 0;
  const ringLabel = row.totalDays ? t('dashboard.bots.remaining_label', { count: left, total: row.totalDays }) : t('dashboard.common.days_left', { count: left });

  return (
    <article className={`pg-glow-card overflow-hidden flex flex-col ${row.active ? '' : 'opacity-80'}`}>
      <div className="relative aspect-[16/10]">
        {info.product
          ? <div className={`absolute inset-0 ${row.active ? '' : 'grayscale-[0.6]'}`}><BotImage product={info.product} ratio={false} className="h-full w-full" sizes="(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 92vw" /></div>
          : <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_42%,rgb(125_36_241/0.22),transparent_72%),#0B0912]" aria-hidden="true" />}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-card to-transparent" aria-hidden="true" />
        <div className="absolute top-3 start-3"><StatusPill status={row.active ? 'active' : 'expired'} /></div>
        {!info.product && <div className="absolute inset-0 flex items-center justify-center text-lavender/50" aria-hidden="true"><Icon name="bot" size={40} /></div>}
      </div>

      <div className="relative -mt-6 px-5 pb-5 flex-1 flex flex-col">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 pb-1">
            <h3 className="text-lg font-medium text-ink leading-tight truncate"><bdi>{name}</bdi></h3>
            {info.plan && <p className="mt-1.5"><span className="pg-chip !py-0.5 !px-2.5 !text-[11px] !text-lavender !border-lavender/30">{info.plan}</span></p>}
          </div>
          {row.active && <DaysRing remaining={row.daysLeft} total={row.totalDays} label={ringLabel} size={72} />}
        </div>

        <dl className="grid grid-cols-2 gap-3 mt-4">
          <div><dt className="text-[11px] text-muted">{t('dashboard.bots.start')}</dt><dd className="text-sm text-ink/90 mt-0.5">{date(row.start, lang)}</dd></div>
          <div><dt className="text-[11px] text-muted">{row.active ? t('dashboard.bots.end') : t('dashboard.bots.ended')}</dt><dd className="text-sm text-ink/90 mt-0.5">{date(row.end, lang)}</dd></div>
        </dl>

        {row.active && <div className="mt-4"><PeriodBar used={row.used} label={t('dashboard.bots.used_label')} /></div>}
        {row.active && left === 0 && <p className="mt-2 text-xs text-danger">{t('dashboard.common.ends_today')}</p>}

        <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
          {info.slug && (
            <Link to={`/bots/${info.slug}#plans`} className={`pg-btn ${row.active && left > 14 ? 'pg-btn--ghost' : 'pg-btn--primary'} pg-btn--sm`}>
              <Icon name="refresh" size={15} />{t('dashboard.common.renew')}
            </Link>
          )}
          {onDetails && (
            <button type="button" onClick={onDetails} className="pg-btn pg-btn--ghost pg-btn--sm">
              {t('dashboard.common.details')}
            </button>
          )}
          {detailsHref && !onDetails && (
            <Link to={detailsHref} className="pg-btn pg-btn--ghost pg-btn--sm">{t('dashboard.common.details')}</Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function SubscriptionCardSkeleton() {
  return (
    <div className="pg-glow-card overflow-hidden" aria-hidden="true">
      <span className="pg-skeleton block aspect-[16/10] !rounded-none" />
      <div className="p-5 flex flex-col gap-3">
        <span className="pg-skeleton block h-4 w-1/2 rounded-lg" />
        <span className="pg-skeleton block h-3 w-1/4 rounded-lg" />
        <span className="pg-skeleton block h-1.5 w-full rounded-full mt-3" />
      </div>
    </div>
  );
}
