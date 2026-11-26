import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { accountApi } from '../../lib/accountApi';
import { localized } from '../../lib/format';
import type { ApiNotification, Lang } from '../../lib/types';
import { Alert } from '../../components/store/ui';
import { Icon } from './icons';
import { KEYS, NOTIFICATIONS_PER_PAGE, fetchNotifications, relativeTime, useNotifications, useUnread, type NotificationPage } from './model';
import { errorMessage, invalidate, mutate } from '../../lib/accountCache';
import { EmptyState, ErrorState, FilterChips, LoadingBlock, NotificationIcon, PageHeader, Panel, useFlash } from './parts';

type Filter = 'all' | 'unread';

const setRead = (id: string | null) => mutate<NotificationPage>(KEYS.notifications, prev => prev && ({
  ...prev, items: prev.items.map(n => (id === null || n.id === id ? { ...n, read: true, read_at: n.read_at ?? new Date().toISOString() } : n)),
}));

export default function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const notes = useNotifications();
  const unread = useUnread().data ?? 0;
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useFlash(5000);

  const items = notes.data?.items ?? [];
  const shown = filter === 'unread' ? items.filter(n => !n.read) : items;
  const hasMore = !!notes.data && notes.data.items.length < notes.data.total;

  const run = async (key: string, fn: () => Promise<unknown>, optimistic: () => void, rollback: () => void) => {
    setBusy(key); setError('');
    optimistic();
    try { await fn(); } catch { rollback(); setError(t('dashboard.notifications.action_failed')); }
    finally { setBusy(null); invalidate(KEYS.unread); }
  };

  const snapshot = () => notes.data;
  const restore = (snap: NotificationPage | undefined) => () => mutate<NotificationPage>(KEYS.notifications, () => snap);

  const markRead = (n: ApiNotification) => {
    const snap = snapshot();
    void run(`r${n.id}`, () => accountApi.markRead(n.id), () => { setRead(n.id); mutate<number>(KEYS.unread, c => Math.max(0, (c ?? 1) - 1)); }, restore(snap));
  };
  const markAll = () => {
    const snap = snapshot();
    void run('all', accountApi.markAllRead, () => { setRead(null); mutate<number>(KEYS.unread, () => 0); }, restore(snap));
  };
  const remove = (n: ApiNotification) => {
    const snap = snapshot();
    void run(`d${n.id}`, () => accountApi.deleteNotification(n.id), () => {
      mutate<NotificationPage>(KEYS.notifications, prev => prev && ({ ...prev, items: prev.items.filter(x => x.id !== n.id), total: Math.max(0, prev.total - 1) }));
      if (!n.read) mutate<number>(KEYS.unread, c => Math.max(0, (c ?? 1) - 1));
    }, restore(snap));
  };

  const loadMore = async () => {
    if (!notes.data) return;
    setMore(true);
    try {
      // Deletes shift the server's pages: ask for the page that follows what we hold
      // (possibly overlapping) and drop duplicates by id.
      const nextPage = Math.floor(notes.data.items.length / NOTIFICATIONS_PER_PAGE) + 1;
      const next = await fetchNotifications(nextPage);
      mutate<NotificationPage>(KEYS.notifications, prev => prev && ({
        ...next, items: [...prev.items, ...next.items.filter(n => !prev.items.some(p => p.id === n.id))],
      }));
    } catch (e) { setError(errorMessage(e, t('dashboard.notifications.action_failed'))); }
    finally { setMore(false); }
  };

  return (
    <>
      <PageHeader title={t('dashboard.notifications.title')} sub={t('dashboard.notifications.sub')}
        actions={unread > 0 && (
          <button type="button" onClick={markAll} disabled={busy === 'all'} className="pg-btn pg-btn--outline pg-btn--sm">
            <Icon name="checks" size={16} />{t('dashboard.notifications.mark_all')}
          </button>
        )} />

      <div className="mb-5">
        <FilterChips<Filter> value={filter} onChange={setFilter} label={t('dashboard.notifications.title')}
          options={[
            { key: 'all', label: t('dashboard.common.all'), count: notes.data?.total },
            { key: 'unread', label: t('dashboard.notifications.filter_unread'), count: unread },
          ]} />
      </div>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <Panel bodyClass="p-2 sm:p-3">
        {notes.loading ? <LoadingBlock rows={5} className="p-3" />
          : notes.error ? <ErrorState message={errorMessage(notes.error, '')} onRetry={notes.reload} />
          : !items.length ? <EmptyState icon="bell" title={t('dashboard.notifications.empty_title')} body={t('dashboard.notifications.empty_body')} />
          : !shown.length ? <EmptyState icon="checks" title={t('dashboard.notifications.unread_empty')} compact />
          : (
            <ul className="flex flex-col pg-enter-stagger" aria-live="polite">
              {shown.map(n => {
                const title = localized(n.title, lang);
                const message = localized(n.message, lang);
                return (
                  <li key={n.id} className={`group relative flex items-start gap-3.5 rounded-2xl px-3 sm:px-4 py-4 transition-colors ${n.read ? '' : 'bg-primary/[0.06]'} hover:bg-white/[0.03]`}>
                    <NotificationIcon kind={n.notification_type} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2">
                        <p className={`text-sm leading-snug flex-1 min-w-0 ${n.read ? 'text-ink/80' : 'text-ink font-medium'}`}>{title}</p>
                        {!n.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-lavender shadow-[0_0_8px_rgba(165,124,251,0.9)] shrink-0"><span className="sr-only">{t('dashboard.notifications.unread')}</span></span>}
                      </div>
                      {message && <p className="text-[13px] text-muted mt-1 leading-relaxed">{message}</p>}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <time dateTime={n.created_at} className="text-[11px] text-muted/80">{relativeTime(n.created_at, lang)}</time>
                        {!n.read && (
                          <button type="button" onClick={() => markRead(n)} disabled={busy === `r${n.id}`}
                            aria-label={t('dashboard.notifications.mark_read_label', { title })}
                            className="inline-flex items-center gap-1 text-xs font-medium text-lavender hover:text-ink transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 disabled:opacity-50">
                            <Icon name="check" size={14} />{t('dashboard.notifications.mark_read')}
                          </button>
                        )}
                      </div>
                    </div>
                    <button type="button" onClick={() => remove(n)} disabled={busy === `d${n.id}`}
                      aria-label={t('dashboard.notifications.delete_label', { title })} title={t('dashboard.notifications.delete')}
                      className="w-9 h-9 -me-1 rounded-full flex items-center justify-center text-muted/70 hover:text-danger hover:bg-danger/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 shrink-0 disabled:opacity-50">
                      <Icon name="trash" size={17} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        {hasMore && !notes.loading && (
          <div className="flex justify-center p-3">
            <button type="button" onClick={loadMore} disabled={more} className="pg-btn pg-btn--ghost pg-btn--sm">
              {more && <Icon name="refresh" size={14} className="animate-spin" />}{t('dashboard.notifications.load_more')}
            </button>
          </div>
        )}
      </Panel>
    </>
  );
}
