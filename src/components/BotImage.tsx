import { useEffect, useRef, useState } from 'react';
import type { Product } from '../data/products';
import BotVisual from './BotVisual';

type State = 'loading' | 'ready' | 'missing';

// Files that failed once in this page load: later cards go straight to the fallback.
const missing = new Set<string>();

const reducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

interface Props {
  product: Product;
  /** Above-the-fold hero: load eagerly with high fetch priority. */
  priority?: boolean;
  /** Keep the image's own box (1600×1195, default). Pass false when the parent sets the size. */
  ratio?: boolean;
  /** `sizes` for the 800w / 1600w srcset. */
  sizes?: string;
  /** Empty = decorative (the card already names the bot). */
  alt?: string;
  className?: string;
}

/**
 * Per-bot product shot: `public/media/bots/<slug>.webp` (1600×1195) + `<slug>-800.webp`, dark violet ground. Until that
 * file exists — or if it fails — the SVG BotVisual is shown in the same box, so
 * there is no layout shift either way. The photo fades in over the SVG once decoded.
 */
export default function BotImage({ product, priority = false, ratio = true, alt = '', sizes = '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 92vw', className = '' }: Props) {
  const src = `/media/bots/${product.slug}.webp`;
  const srcSet = `/media/bots/${product.slug}-800.webp 800w, ${src} 1600w`;
  const [state, setState] = useState<State>(() => (missing.has(src) ? 'missing' : 'loading'));
  const ref = useRef<HTMLImageElement>(null);

  // A cached image can finish before React's handlers are attached.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? 'ready' : 'missing');
  }, [src]);

  const fail = () => { missing.add(src); setState('missing'); };
  // React 18 has no camelCase fetchPriority prop; the lowercase attribute passes straight through.
  const hint = (priority ? { fetchpriority: 'high' } : {}) as Record<string, string>;

  return (
    <div className={`relative overflow-hidden ${ratio ? 'aspect-[1600/1195]' : ''} ${className}`} dir="ltr"
      style={{ background: 'radial-gradient(70% 60% at 50% 42%, rgb(125 36 241 / 0.22), transparent 72%), #0B0912' }}>
      {state !== 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center p-[6%]" aria-hidden="true">
          <BotVisual product={product} height="100%" animated={!reducedMotion()} />
        </div>
      )}
      {state !== 'missing' && (
        <img ref={ref} src={src} srcSet={srcSet} sizes={sizes} alt={alt} width={1600} height={1195}
          loading={priority ? 'eager' : 'lazy'} decoding="async" {...hint}
          onLoad={() => setState('ready')} onError={fail}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${state === 'ready' ? 'opacity-100' : 'opacity-0'}`} />
      )}
    </div>
  );
}
