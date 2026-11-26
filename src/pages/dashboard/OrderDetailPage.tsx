import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BotImage from '../../components/BotImage';
import { Alert, StatusPill } from '../../components/store/ui';
import { PillButton } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { useCatalog } from '../../lib/catalog';
import { date, isNumericId, money, toNumber } from '../../lib/format';
import { isFailed, isPaid } from '../../lib/store';
import type { Lang } from '../../lib/types';
import { Icon } from './icons';
import { orderDate, orderInfo } from './model';
import { errorMessage, orderKey, useResource } from '../../lib/accountCache';
import { Detail, EmptyState, ErrorState, MethodLabel, Panel, Skeleton } from './parts';

export default function OrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const valid = isNumericId(id);
  const order = useResource(orderKey(valid ? id : 'invalid'), () => (valid ? api.order(id) : Promise.reject(new ApiError(404, t('dashboard.orders.not_found')))));
  const catalog = useCatalog();
  const bots = catalog.status === 'ready' ? catalog.bots : null;

  const back = (
    <Link to="/dashboard/orders" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink transition-colors mb-5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
      <Icon name="back" size={15} />{t('dashboard.orders.back')}
    </Link>
  );

  if (order.loading) {
    return (
      <div role="status" aria-label={t('dashboard.common.loading')}>
        {back}
        <Skeleton className="h-9 w-64 mb-3" /><Skeleton className="h-4 w-40 mb-8" />
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6"><Skeleton className="h-72 !rounded-card" /><Skeleton className="h-72 !rounded-card" /></div>
      </div>
    );
  }
  if (order.error || !order.data) {
    const notFound = order.error instanceof ApiError && order.error.kind === 'not_found';
    return (
      <div>{back}
        <Panel>{notFound
          ? <EmptyState icon="receipt" title={t('dashboard.orders.not_found')} action={<PillButton to="/dashboard/orders" variant="outline" size="sm">{t('dashboard.orders.back')}</PillButton>} />
          : <ErrorState message={errorMessage(order.error, '')} onRetry={order.reload} />}
        </Panel>
      </div>
    );
  }

  const o = order.data;
  const info = orderInfo(bots, o, t, lang);
  const paid = isPaid(o.payment_status);
  const failed = isFailed(o.payment_status);
  const original = toNumber(o.original_price) || toNumber(o.price);
  const discount = toNumber(o.discount_amount);

  return (
    <div>
      {back}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7 pg-rise">
        <div className="min-w-0">
          <p className="text-xs text-muted mb-1.5">{t('dashboard.orders.number')}</p>
          <h1 className="pg-display text-2xl sm:text-3xl text-ink font-mono break-all" dir="ltr">{o.order_number}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <StatusPill status={String(o.payment_status)} />
            <span className="text-xs text-muted inline-flex items-center gap-1.5"><Icon name="calendar" size={14} />{date(orderDate(o), lang)}</span>
          </div>
        </div>
        {paid && (
          <PillButton to={`/dashboard/orders/${o.id}/invoice`} variant="light">
            <Icon name="file" size={16} />{t('dashboard.orders.view_invoice')}
          </PillButton>
        )}
      </div>

      {!paid && (
        <div className="mb-6">
          <Alert tone={failed ? 'error' : 'info'}>{failed ? t('dashboard.orders.failed_note') : t('dashboard.orders.pending_note')}</Alert>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
        <Panel title={t('dashboard.orders.item')} bodyClass="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row gap-5">
            {info.product && <BotImage product={info.product} sizes="(min-width: 640px) 240px, 92vw" className="sm:w-60 rounded-2xl border border-line shrink-0" />}
            <div className="min-w-0 flex-1">
              <p className="text-xl font-medium text-ink"><bdi>{info.name || o.package?.name || t('account.order')}</bdi></p>
              {info.plan && <p className="mt-2"><span className="pg-chip !py-0.5 !px-2.5 !text-[11px] !text-lavender !border-lavender/30">{info.plan}</span></p>}
              <dl className="mt-5">
                <Detail label={t('dashboard.orders.method')}><MethodLabel method={o.payment_method} /></Detail>
                <Detail label={t('dashboard.orders.date')}>{date(orderDate(o), lang)}</Detail>
                {o.transaction_id && <Detail label={t('dashboard.orders.transaction')} ltr><span className="font-mono text-xs break-all">{o.transaction_id}</span></Detail>}
              </dl>
              {info.slug && (
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <PillButton to={`/bots/${info.slug}${failed ? '' : '#plans'}`} variant={failed ? 'primary' : 'ghost'} size="sm">
                    {failed ? t('dashboard.orders.try_again') : t('dashboard.bots.open_bot_page')}
                  </PillButton>
                </div>
              )}
            </div>
          </div>
        </Panel>

        <Panel title={t('dashboard.orders.summary')}>
          <dl>
            <Detail label={t('dashboard.orders.subtotal')} ltr>{money(original)}</Detail>
            {discount > 0 && <Detail label={t('dashboard.orders.discount')} ltr><span className="text-success">−{money(discount)}</span></Detail>}
          </dl>
          <div className="mt-4 pt-4 border-t border-line flex items-baseline justify-between gap-4">
            <span className="text-sm font-medium text-ink">{t('dashboard.orders.total')}</span>
            <span className="text-3xl font-medium text-lavender tabular-nums" dir="ltr">{money(o.price)}</span>
          </div>
          <div className="mt-6 rounded-2xl border border-line bg-white/[0.02] p-4 flex items-center gap-3">
            <Icon name="support" size={18} className="text-lavender" />
            <p className="text-xs text-muted flex-1">{t('dashboard.orders.need_help')}</p>
            <Link to="/dashboard/support" className="text-xs font-medium text-lavender hover:text-ink rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">{t('dashboard.nav.support')}</Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
