/** @type {import('tailwindcss').Config} */
// Design tokens live as CSS variables in src/index.css (:root); Tailwind reads them
// as RGB channels so opacity modifiers work: bg-primary/10, border-light/20 …
// See DESIGN.md for the full system.
const v = name => `rgb(var(--pg-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg:       v('bg'),
        surface:  v('surface'),
        card:     v('card'),
        primary:  v('primary'),
        lavender: v('lavender'),
        light:    v('light'),
        ink:      v('ink'),
        muted:    v('muted'),
        line:     'rgba(255,255,255,0.08)',
        danger:   '#FF5C7A',
        success:  '#34D399',
        warn:     '#F5B748', // crypto network / loss warnings only
      },
      fontFamily: {
        // One family for headings and body. Arabic glyphs fall through to IBM Plex Sans Arabic,
        // so mixed text (Arabic + MT4, XAU/USD) keeps Fira Sans for the Latin parts.
        sans:    ["'Fira Sans'", "'IBM Plex Sans Arabic'", 'system-ui', 'sans-serif'],
        display: ["'Fira Sans'", "'IBM Plex Sans Arabic'", 'system-ui', 'sans-serif'],
        body:    ["'Fira Sans'", "'IBM Plex Sans Arabic'", 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '20px',
        frame: '32px',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      maxWidth: {
        site: '1200px',
      },
    },
  },
  plugins: [],
};
