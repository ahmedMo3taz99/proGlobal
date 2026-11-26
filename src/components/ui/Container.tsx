import type { ReactNode } from 'react';

/** Centered content column (max 1200px) with the site gutter. */
export default function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-site px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>;
}
