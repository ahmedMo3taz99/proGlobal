import { useId } from 'react';
import { useReveal } from './Reveal';

interface Props {
  /** Bar heights, 0–100. */
  values: number[];
  /** One label per bar, shown under it (kept LTR). */
  labels?: string[];
  /** Index of the bar drawn in the purple gradient. */
  highlight?: number;
  /** Optional y-axis tick labels, top to bottom. */
  ticks?: string[];
  className?: string;
  /** Accessible summary of what the chart shows. */
  ariaLabel: string;
}

const BAR_W = 32;
const GAP = 40;
const H = 200;

/**
 * Pill bars with a diagonal hatch fill, one bar in a purple gradient (the
 * reference's "Performance Overview"). Pure SVG; bars grow in once on reveal.
 */
export default function HatchBars({ values, labels, highlight = -1, ticks, className = '', ariaLabel }: Props) {
  const uid = useId().replace(/:/g, '');
  const ref = useReveal<HTMLDivElement>();
  const W = values.length * (BAR_W + GAP) - GAP;

  return (
    <div ref={ref} className={`relative ${className}`} dir="ltr">
      <div className="flex gap-3">
        {ticks && (
          <div aria-hidden="true" className="hidden sm:flex flex-col justify-between py-1 text-[10px] text-muted/70 tabular-nums">
            {ticks.map(t => <span key={t}>{t}</span>)}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" role="img" aria-label={ariaLabel}>
            <defs>
              <pattern id={`h-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" fill="#232129" />
                <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(255,255,255,0.16)" strokeWidth="1.4" />
              </pattern>
              <pattern id={`hl-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="7" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
              </pattern>
              <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A57CFB" />
                <stop offset="45%" stopColor="#7D24F1" />
                <stop offset="100%" stopColor="#F1EBFE" />
              </linearGradient>
              <linearGradient id={`m-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff" stopOpacity="0" />
                <stop offset="55%" stopColor="#fff" stopOpacity="0" />
                <stop offset="100%" stopColor="#fff" stopOpacity="1" />
              </linearGradient>
              <mask id={`mk-${uid}`}><rect width={W} height={H} fill={`url(#m-${uid})`} /></mask>
            </defs>
            {[0.25, 0.5, 0.75].map(f => (
              <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" />
            ))}
            {values.map((v, i) => {
              const h = Math.max(BAR_W, (Math.min(100, v) / 100) * H);
              const x = i * (BAR_W + GAP);
              const y = H - h;
              const hl = i === highlight;
              return (
                <g key={i} className="pg-bar" style={{ ['--d' as string]: `${i * 60}ms` }}>
                  <rect x={x} y={y} width={BAR_W} height={h} rx={BAR_W / 2}
                    fill={hl ? `url(#g-${uid})` : `url(#h-${uid})`} />
                  {hl && <rect x={x} y={y} width={BAR_W} height={h} rx={BAR_W / 2} fill={`url(#hl-${uid})`} mask={`url(#mk-${uid})`} />}
                  {hl && <rect x={x} y={y} width={BAR_W} height={h} rx={BAR_W / 2} fill="none" stroke="rgba(255,255,255,0.35)" />}
                </g>
              );
            })}
          </svg>
          {labels && (
            <div aria-hidden="true" className="mt-3 grid text-center text-[10px] sm:text-[11px] text-muted/80 tabular-nums"
              style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
              {labels.map((l, i) => <span key={i} className={i === highlight ? 'text-light' : ''}>{l}</span>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
