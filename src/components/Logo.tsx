import { Link } from 'react-router-dom';

interface Props { onClick?: () => void; }

/** Wordmark with a small arc mark echoing the hero horizon. */
export default function Logo({ onClick }: Props) {
  return (
    <Link to="/" onClick={onClick} aria-label="Pro Global Solutions" dir="ltr"
      className="group inline-flex items-center gap-2.5 leading-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <defs>
          <linearGradient id="pg-logo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F1EBFE" />
            <stop offset="55%" stopColor="#A57CFB" />
            <stop offset="100%" stopColor="#7D24F1" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="15" fill="none" stroke="url(#pg-logo-g)" strokeWidth="1.5" />
        <path d="M5 20.5C8 15.5 12 13 16 13s8 2.5 11 7.5" fill="none" stroke="#F1EBFE" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="13" r="2.2" fill="#A57CFB" />
      </svg>
      <span className="flex flex-col">
        <span className="font-medium text-[15px] sm:text-base text-ink tracking-tight">Pro Global</span>
        <span className="text-[9px] text-muted/70 tracking-[0.28em] uppercase mt-0.5">Solutions</span>
      </span>
    </Link>
  );
}
