import type { ReactNode } from 'react';
import Sparkline from './Sparkline';
import { useReveal } from './Reveal';

interface Stat { label: ReactNode; value: ReactNode; }

interface Props {
  label: ReactNode;
  value: ReactNode;
  /** Small pill at the top-end corner. */
  badge?: ReactNode;
  icon?: ReactNode;
  spark?: number[];
  stats?: Stat[];
  className?: string;
}

/** Side stats card: icon + badge, label, big value, sparkline, then a 2-up grid of small stats. */
export default function StatPanel({ label, value, badge, icon, spark, stats = [], className = '' }: Props) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={`rounded-card border border-line bg-surface p-5 flex flex-col ${className}`}>
      <div className="flex items-center justify-between">
        <span className="w-9 h-9 rounded-full bg-gradient-to-br from-lavender to-primary flex items-center justify-center text-white" aria-hidden="true">
          {icon ?? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>
          )}
        </span>
        {badge && <span className="rounded-full bg-white/[0.06] border border-line px-2.5 py-1 text-[11px] text-lavender">{badge}</span>}
      </div>
      <p className="mt-5 text-xs text-muted">{label}</p>
      <p className="mt-1 text-3xl font-medium text-ink tracking-tight">{value}</p>
      {spark && <Sparkline values={spark} className="mt-4" />}
      {stats.length > 0 && (
        <dl className="mt-auto pt-5 grid grid-cols-2 border-t border-line">
          {stats.map((s, i) => (
            <div key={i} className={`pt-4 ${i % 2 ? 'ps-4 border-s border-line' : 'pe-4'} ${i > 1 ? 'border-t border-line mt-4' : ''}`}>
              <dt className="text-[11px] text-muted">{s.label}</dt>
              <dd className="mt-1 text-xl font-medium text-ink">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
