import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Filled purple. */
  active?: boolean;
  /** For chips placed on a solid purple card. */
  onSolid?: boolean;
  className?: string;
}

/** Small outline pill tag. */
export default function Chip({ children, active, onSolid, className = '' }: Props) {
  return (
    <span className={`pg-chip ${active ? 'pg-chip--active' : ''} ${onSolid ? 'pg-chip--on-solid' : ''} ${className}`}>
      {children}
    </span>
  );
}
