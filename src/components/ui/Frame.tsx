import { createElement, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  as?: keyof JSX.IntrinsicElements;
  id?: string;
  className?: string;
  /** Rounded corners + thin light border (boxed panel). Default false = full-bleed, edge to edge. */
  inset?: boolean;
  ariaLabel?: string;
}

/**
 * Section shell. By default full-bleed: full viewport width, no border, clips its
 * glows. Put Beams / HorizonArc inside it (they sit at z-0); give content
 * `relative z-10` and wrap it in <Container> for the readable max-width.
 */
export default function Frame({ children, as = 'div', id, className = '', inset = false, ariaLabel }: Props) {
  return createElement(as, {
    id,
    'aria-label': ariaLabel,
    className: `pg-frame ${inset ? 'pg-frame--inset' : ''} ${className}`,
  }, children);
}
