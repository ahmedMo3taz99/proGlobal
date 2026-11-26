import { useId } from 'react';

// Isometric stack of glowing cubes (the reference's "introducing" visual), drawn in SVG.
const W = 44;      // cube width on screen
const H = W / 2;   // top-face height (2:1 isometric)
const Z = 26;      // cube vertical height
const CX = 200;
const CY = 190;

const HEIGHTS = [
  [3, 2, 2],
  [2, 4, 1],
  [1, 2, 3],
];

type Cube = { i: number; j: number; k: number };
const cubes: Cube[] = [];
HEIGHTS.forEach((row, i) => row.forEach((h, j) => { for (let k = 0; k < h; k++) cubes.push({ i, j, k }); }));
// Painter's order: back to front, bottom to top.
cubes.sort((a, b) => (a.i + a.j) - (b.i + b.j) || a.k - b.k);

function project(i: number, j: number, k: number) {
  return { x: CX + (i - j) * (W / 2), y: CY + (i + j) * (H / 2) - k * Z };
}

const CIRCUITS = [
  'M110 262 L70 282 L40 282', 'M128 272 L96 300 L60 300', 'M290 262 L330 282 L362 282', 'M272 272 L304 300 L344 300',
  'M150 292 L150 326', 'M250 292 L250 326', 'M200 308 L200 340',
];

export default function IsoStack({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 400 360" className={className} role="img" aria-hidden="true">
      <defs>
        <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7D24F1" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#7D24F1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`top-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F1EBFE" />
          <stop offset="100%" stopColor="#B595FC" />
        </linearGradient>
        <linearGradient id={`left-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9C63F8" />
          <stop offset="100%" stopColor="#6A1BD6" />
        </linearGradient>
        <linearGradient id={`right-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7D3BEA" />
          <stop offset="100%" stopColor="#3F0E8C" />
        </linearGradient>
      </defs>

      <ellipse cx="200" cy="250" rx="190" ry="110" fill={`url(#glow-${uid})`} />

      <g stroke="#A57CFB" strokeOpacity="0.55" strokeWidth="1" fill="none">
        {CIRCUITS.map(d => <path key={d} d={d} />)}
      </g>
      <g fill="#C9B3FD">
        {[[40, 282], [60, 300], [362, 282], [344, 300], [150, 326], [250, 326], [200, 340]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" />
        ))}
      </g>

      {/* Base plate */}
      {(() => {
        const a = project(-0.3, -0.3, 0), b = project(3.3, -0.3, 0), c = project(3.3, 3.3, 0), d = project(-0.3, 3.3, 0);
        return (
          <>
            <path d={`M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y} L${d.x} ${d.y} Z`}
              fill="#2A0F5C" stroke="#A57CFB" strokeOpacity="0.6" />
            <path d={`M${d.x} ${d.y} L${c.x} ${c.y} L${c.x} ${c.y + 10} L${d.x} ${d.y + 10} Z`} fill="#5B17B8" />
            <path d={`M${c.x} ${c.y} L${b.x} ${b.y} L${b.x} ${b.y + 10} L${c.x} ${c.y + 10} Z`} fill="#3F0E8C" />
          </>
        );
      })()}

      <g className="pg-iso-float">
        {cubes.map(({ i, j, k }) => {
          const p = project(i, j, k + 1);
          const top = `M${p.x} ${p.y} L${p.x + W / 2} ${p.y} L${p.x} ${p.y + H} L${p.x - W / 2} ${p.y} Z`;
          const left = `M${p.x - W / 2} ${p.y} L${p.x} ${p.y + H} L${p.x} ${p.y + H + Z} L${p.x - W / 2} ${p.y + H / 2 + Z} Z`;
          const right = `M${p.x} ${p.y + H} L${p.x + W / 2} ${p.y} L${p.x + W / 2} ${p.y + H / 2 + Z} L${p.x} ${p.y + H + Z} Z`;
          return (
            <g key={`${i}-${j}-${k}`} stroke="#E9DEFF" strokeOpacity="0.35" strokeWidth="0.6" strokeLinejoin="round">
              <path d={left} fill={`url(#left-${uid})`} />
              <path d={right} fill={`url(#right-${uid})`} />
              <path d={top} fill={`url(#top-${uid})`} />
            </g>
          );
        })}
      </g>

      {/* Rising particles */}
      <g fill="#E9DEFF">
        {[[176, 40, 0.9], [196, 22, 0.6], [214, 52, 0.8], [232, 30, 0.5], [160, 70, 0.5], [244, 72, 0.7], [204, 64, 1]].map(([x, y, o], n) => (
          <rect key={n} x={x} y={y} width="3" height="3" rx="0.5" opacity={o} className="pg-iso-spark" style={{ animationDelay: `${n * 0.4}s` }} />
        ))}
      </g>
    </svg>
  );
}
