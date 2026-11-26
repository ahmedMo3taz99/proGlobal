import { createElement, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * One shared IntersectionObserver for every <Reveal>: adds `is-in` once the
 * element enters the viewport, then stops watching it. The motion itself is CSS
 * (.pg-reveal in index.css: opacity + translate only) and is switched off under
 * prefers-reduced-motion.
 */
let io: IntersectionObserver | null = null;
function observer(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null;
  if (!io) {
    io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io!.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  }
  return io;
}

/** Hook form: returns a ref that gets `is-in` when visible (use with .pg-reveal or .pg-bar children). */
export function useReveal<T extends Element>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = observer();
    if (!o) { el.classList.add('is-in'); return; }
    o.observe(el);
    return () => o.unobserve(el);
  }, []);
  return ref;
}

interface Props {
  children: ReactNode;
  /** Delay in ms, for staggering siblings. */
  delay?: number;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
  style?: CSSProperties;
  id?: string;
}

export default function Reveal({ children, delay = 0, as = 'div', className = '', style, id }: Props) {
  const ref = useReveal<HTMLElement>();
  return createElement(as, {
    ref, id,
    className: `pg-reveal ${className}`,
    style: delay ? { ...style, ['--d' as string]: `${delay}ms` } : style,
  }, children);
}
