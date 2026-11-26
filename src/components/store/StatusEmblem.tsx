import { motion } from 'motion/react';

export type EmblemState = 'pending' | 'success' | 'failure' | 'unknown';

/** Large animated status mark used on the payment screens. */
export default function StatusEmblem({ state }: { state: EmblemState }) {
  const c = state === 'success' ? '#22C55E' : state === 'failure' ? '#FF4D6D' : state === 'unknown' ? '#F5C542' : '#A57CFB';
  return (
    <div className="relative w-28 h-28 mx-auto" aria-hidden="true">
      {state === 'pending' && [0, 1].map(i => (
        <motion.span key={i} className="absolute inset-0 rounded-full border"
          style={{ borderColor: c + '55' }}
          initial={{ scale: 0.8, opacity: 0.8 }} animate={{ scale: 1.6, opacity: 0 }}
          transition={{ duration: 2.2, repeat: Infinity, delay: i * 1.1, ease: 'easeOut' }} />
      ))}
      <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${c}22 0%, transparent 70%)` }} />
      <svg viewBox="0 0 112 112" className="absolute inset-0">
        <circle cx="56" cy="56" r="44" fill="#0E0C12" stroke={c + '30'} strokeWidth="2" />
        {state === 'pending' ? (
          <motion.circle cx="56" cy="56" r="44" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round"
            strokeDasharray="70 207" style={{ transformOrigin: '56px 56px' }}
            animate={{ rotate: 360 }} transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }} />
        ) : (
          <motion.circle cx="56" cy="56" r="44" fill="none" stroke={c} strokeWidth="2.5"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: 'easeOut' }} />
        )}
        {state === 'success' && (
          <motion.path d="M38 57l12 12 25-26" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.45, ease: 'easeOut' }} />
        )}
        {state === 'failure' && (
          <motion.path d="M42 42l28 28M70 42L42 70" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.45 }} />
        )}
        {state === 'unknown' && (
          <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }}>
            <path d="M56 38v22" stroke={c} strokeWidth="5" strokeLinecap="round" />
            <circle cx="56" cy="72" r="3.5" fill={c} />
          </motion.g>
        )}
        {state === 'pending' && (
          <g fill={c}>
            {[0, 1, 2].map(i => (
              <motion.circle key={i} cx={44 + i * 12} cy="56" r="3"
                animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }} />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
