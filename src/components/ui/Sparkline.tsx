import { useId } from 'react';

interface Props { values: number[]; height?: number; className?: string; }

/** Tiny area sparkline in lavender. Draws itself when an ancestor gets `is-in`. */
export default function Sparkline({ values, height = 64, className = '' }: Props) {
  const uid = useId().replace(/:/g, '');
  const W = 240;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * W,
    height - 4 - ((v - min) / (max - min || 1)) * (height - 10),
  ]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className={`block w-full h-auto ${className}`} aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`s-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A57CFB" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#A57CFB" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${W} ${height} L0 ${height} Z`} fill={`url(#s-${uid})`} />
      <path d={line} pathLength={1} className="pg-draw" fill="none" stroke="#C9B3FD" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
