import { useTranslation } from 'react-i18next';
import { date } from '../../lib/format';
import type { Lang, UserFile } from '../../lib/types';
import { Icon, type IconName } from './icons';
import { useFiles } from './model';
import { errorMessage } from '../../lib/accountCache';
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Panel } from './parts';

const TYPE_ICON: Record<string, IconName> = { image: 'camera', document: 'file', video: 'spark', audio: 'bell' };

/** Only http(s) links are opened; anything else is shown as a name. */
const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : null);

export default function FilesPage() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const files = useFiles();
  const list: UserFile[] = files.data ?? [];

  return (
    <>
      <PageHeader title={t('dashboard.files.title')} sub={t('dashboard.files.sub')} />
      <Panel bodyClass="p-2 sm:p-3">
        {files.loading ? <LoadingBlock rows={4} className="p-3" />
          : files.error ? <ErrorState message={errorMessage(files.error, '')} onRetry={files.reload} />
          : list.length === 0 ? <EmptyState icon="folder" title={t('dashboard.files.empty_title')} body={t('dashboard.files.empty_body')} />
          : (
            <ul className="divide-y divide-line">
              {list.map((f, i) => {
                const url = safeUrl(f.url);
                return (
                  <li key={`${f.id}-${i}`} className="flex items-center gap-3 px-3 py-3.5">
                    <span className="w-10 h-10 rounded-xl bg-primary/12 border border-primary/25 text-lavender flex items-center justify-center shrink-0">
                      <Icon name={TYPE_ICON[f.file_type ?? ''] ?? 'file'} size={18} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm text-ink truncate" dir="auto">{f.original_name}</span>
                      <span className="block text-[11px] text-muted mt-0.5">
                        {f.file_size_formatted && <bdi dir="ltr">{f.file_size_formatted}</bdi>}
                        {f.uploaded_at && <> · {t('dashboard.files.uploaded')} {date(f.uploaded_at, lang)}</>}
                      </span>
                    </span>
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="pg-btn pg-btn--ghost pg-btn--sm">
                        {t('dashboard.files.open')}<Icon name="external" size={14} />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
      </Panel>
    </>
  );
}
