import type { ReactNode } from 'react';
import Reveal from './Reveal';

interface Props {
  title: ReactNode;
  /** Short paragraph: sits at the end side on desktop (split) or below (center). */
  aside?: ReactNode;
  eyebrow?: ReactNode;
  align?: 'split' | 'center';
  /** Heading level. Default h2. */
  level?: 'h1' | 'h2';
  className?: string;
}

/** Section title + side paragraph, as in the reference ("title left, small paragraph right"). */
export default function SectionHeading({ title, aside, eyebrow, align = 'split', level = 'h2', className = '' }: Props) {
  const H = level;
  if (align === 'center') {
    return (
      <Reveal className={`flex flex-col items-center text-center ${className}`}>
        {eyebrow && <p className="mb-4 text-xs sm:text-[13px] text-lavender tracking-[0.18em] rtl:tracking-normal uppercase">{eyebrow}</p>}
        <H className="pg-display text-3xl sm:text-4xl lg:text-5xl text-ink max-w-3xl">{title}</H>
        {aside && <p className="mt-5 text-sm sm:text-base text-muted leading-relaxed max-w-xl">{aside}</p>}
      </Reveal>
    );
  }
  return (
    <Reveal className={`grid gap-5 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-16 ${className}`}>
      <div>
        {eyebrow && <p className="mb-4 text-xs sm:text-[13px] text-lavender tracking-[0.18em] rtl:tracking-normal uppercase">{eyebrow}</p>}
        <H className="pg-display text-3xl sm:text-4xl lg:text-[2.75rem] text-ink max-w-xl">{title}</H>
      </div>
      {aside && <p className="text-sm text-muted leading-relaxed md:max-w-sm md:justify-self-end md:pb-1.5">{aside}</p>}
    </Reveal>
  );
}
