import type { CSSProperties, ReactNode } from 'react';

interface Props {
  /** Height of the visible band (CSS length). Default 260px. */
  height?: string;
  /** Diameter of the planet relative to the band width. Larger = flatter arc. Default '160%'. */
  width?: string;
  /** Distance from the band top to the top of the rim. Default '48px'. */
  top?: string;
  /** Fade the planet into the page background at the bottom of the band. Default true. */
  fade?: boolean;
  className?: string;
  /** Content centred on the rim (e.g. a PillButton). */
  children?: ReactNode;
}

/**
 * Glowing planet horizon: a huge circle whose top rim carries a hairline white
 * edge, a lavender halo and a purple glow inside. CSS only (box-shadows on one
 * element), scales with its container, no images.
 */
export default function HorizonArc({ height = '260px', width = '160%', top = '48px', fade = true, className = '', children }: Props) {
  const style = { '--arc-h': height, '--arc-w': width, '--arc-top': top } as CSSProperties;
  return (
    <div className={`pg-arc ${className}`} style={style}>
      <div aria-hidden="true" className="pg-arc__clip">
        <div className="pg-arc__planet" />
        {fade && <div className="pg-arc__fade" />}
      </div>
      {children && (
        <div className="absolute inset-x-0 z-10 flex justify-center" style={{ top: `calc(${top} - 1.5rem)` }}>
          {children}
        </div>
      )}
    </div>
  );
}
