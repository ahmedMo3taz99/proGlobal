export type EmblemState = 'pending' | 'success' | 'failure' | 'unknown';

const COLOR: Record<EmblemState, string> = {
  pending: '#A57CFB',
  success: '#34D399',
  failure: '#FF5C7A',
  unknown: '#F1EBFE',
};

/**
 * Large status mark for the payment screens. CSS-animated (index.css: .pg-emblem-*):
 * pending = two expanding rings + a spinning arc; settled states draw their ring and glyph once.
 * prefers-reduced-motion collapses all of it to the final frame.
 */
export default function StatusEmblem({ state }: { state: EmblemState }) {
  const c = COLOR[state];
  return (
    <div key={state} className="relative w-28 h-28 mx-auto" aria-hidden="true">
      {state === 'pending' && [0, 1].map(i => (
        <span key={i} className="pg-emblem-ring absolute inset-0 rounded-full border" style={{ borderColor: `${c}55` }} />
      ))}
      <div className="absolute -inset-6 rounded-full" style={{ background: `radial-gradient(circle, ${c}33 0%, transparent 65%)` }} />
      <svg viewBox="0 0 112 112" className="absolute inset-0">
        <circle cx="56" cy="56" r="44" fill="#18171A" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
        {state === 'pending' ? (
          <circle className="pg-emblem-spin" cx="56" cy="56" r="44" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="70 207" />
        ) : (
          <circle className="pg-emblem-draw" pathLength={1} cx="56" cy="56" r="44" fill="none" stroke={c} strokeWidth="2.5"
            transform="rotate(-90 56 56)" />
        )}
        {state === 'success' && (
          <path className="pg-emblem-draw" pathLength={1} style={{ ['--d' as string]: '450ms' }}
            d="M38 57l12 12 25-26" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {state === 'failure' && (
          <path className="pg-emblem-draw" pathLength={1} style={{ ['--d' as string]: '450ms' }}
            d="M42 42l28 28M70 42L42 70" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" />
        )}
        {state === 'unknown' && (
          <g className="pg-rise" style={{ ['--d' as string]: '450ms' }}>
            <path d="M56 38v22" stroke={c} strokeWidth="5" strokeLinecap="round" />
            <circle cx="56" cy="72" r="3.5" fill={c} />
          </g>
        )}
        {state === 'pending' && (
          <g fill={c}>
            {[0, 1, 2].map(i => (
              <circle key={i} className="pg-emblem-dot" style={{ ['--d' as string]: `${i * 200}ms` }} cx={44 + i * 12} cy="56" r="3" />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
