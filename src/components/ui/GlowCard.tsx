import { createElement, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Big purple number at the top-end corner, e.g. "01". */
  number?: string;
  /** Solid purple gradient variant (the highlighted card). */
  solid?: boolean;
  /** Lift on hover. Default true. */
  lift?: boolean;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
}

/**
 * Dark card (#18171A) with a gradient border that is strongest at the
 * bottom-end corner (mirrors in RTL) and brightens on hover.
 */
export default function GlowCard({ children, number, solid, lift = true, as = 'div', className = '' }: Props) {
  return createElement(as, {
    className: `pg-glow-card ${solid ? 'pg-glow-card--solid' : ''} ${lift ? 'pg-glow-card--lift' : ''} ${className}`,
  }, (
    <>
      {number && (
        <span aria-hidden="true"
          className={`absolute top-5 end-5 text-[2rem] leading-none font-medium tabular-nums ${solid ? 'text-white/80' : 'text-lavender'}`}>
          {number}
        </span>
      )}
      {children}
    </>
  ));
}
