import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Eyebrow, FadeIn, PageShell } from '../../components/store/ui';

/** Two-column auth layout: brand panel + form card (stacks on mobile). */
export default function AuthFrame({ eyebrow, title, sub, children, footer }: {
  eyebrow: string; title: string; sub?: ReactNode; children: ReactNode; footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const points = [t('auth.point_1'), t('auth.point_2'), t('auth.point_3')];
  return (
    <PageShell>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] gap-10 lg:gap-16 xl:gap-20 items-center">
        <FadeIn className="hidden lg:block">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="font-display font-extrabold text-4xl xl:text-5xl text-[#F0F0FF] tracking-[-0.03em] rtl:tracking-normal leading-[1.02] rtl:leading-[1.25] mb-6">
            {t('auth.panel_title_1')}<br />
            <span className="text-[#9333EA]">{t('auth.panel_title_2')}</span>
          </h1>
          <ul className="flex flex-col gap-4 max-w-md">
            {points.map((p, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 w-6 h-6 rounded-lg border border-[#00E5FF]/25 bg-[#00E5FF]/5 flex items-center justify-center font-mono text-[10px] text-[#00E5FF] shrink-0">0{i + 1}</span>
                <span className="font-body text-sm text-[#F0F0FF]/55 leading-relaxed">{p}</span>
              </li>
            ))}
          </ul>
        </FadeIn>

        <FadeIn delay={0.08}>
          <Card className="p-6 sm:p-9 relative overflow-hidden">
            <div className="absolute -top-24 -end-24 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(147,51,234,0.16)_0%,transparent_70%)] pointer-events-none" aria-hidden="true" />
            <div className="relative">
              <div className="lg:hidden"><Eyebrow>{eyebrow}</Eyebrow></div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#F0F0FF] tracking-tight rtl:tracking-normal mb-2">{title}</h2>
              {sub && <div className="font-body text-sm text-[#F0F0FF]/50 leading-relaxed mb-7">{sub}</div>}
              {children}
            </div>
          </Card>
          {footer && <div className="mt-5 text-center font-body text-sm text-[#F0F0FF]/45">{footer}</div>}
        </FadeIn>
      </div>
    </PageShell>
  );
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const phoneDigitsOk = (v: string) => { const d = v.replace(/\D/g, '').replace(/^0+/, ''); return d.length >= 6 && d.length <= 14; };
