import type { ReactNode, MouseEventHandler } from 'react';
import { Link } from 'react-router-dom';

export type PillVariant = 'light' | 'primary' | 'outline' | 'ghost';
export type PillSize = 'sm' | 'md' | 'lg';

interface Props {
  children: ReactNode;
  variant?: PillVariant;
  size?: PillSize;
  /** Internal route → renders a router <Link>. */
  to?: string;
  /** External/mailto/tel URL → renders an <a>. */
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  /** Adds a trailing arrow that mirrors in RTL. */
  arrow?: boolean;
  target?: string;
}

export function Arrow({ className = '' }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`rtl:-scale-x-100 ${className}`}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** The site's only button shape: a pill. light = hero CTA, primary = filled purple, outline = purple border. */
export default function PillButton({
  children, variant = 'primary', size = 'md', to, href, onClick, type = 'button', disabled, className = '', ariaLabel, arrow, target,
}: Props) {
  const cls = `pg-btn pg-btn--${variant} pg-btn--${size} ${className}`;
  const body = <>{children}{arrow && <Arrow />}</>;
  if (to) return <Link to={to} onClick={onClick} className={cls} aria-label={ariaLabel}>{body}</Link>;
  if (href) {
    return (
      <a href={href} onClick={onClick} className={cls} aria-label={ariaLabel} target={target}
        rel={target === '_blank' ? 'noopener noreferrer' : undefined}>{body}</a>
    );
  }
  return <button type={type} onClick={onClick} disabled={disabled} className={cls} aria-label={ariaLabel}>{body}</button>;
}
