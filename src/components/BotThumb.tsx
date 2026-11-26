import { useState } from 'react';
import type { Product } from '../data/products';

/**
 * Small bot thumbnail for lists and tables: the 800w shot, loaded eagerly with no
 * fade (a lazy, faded BotImage can stay invisible inside tables), and a violet
 * tile with the bot's initial if the file is missing.
 */
export default function BotThumb({ product, className = '' }: { product: Product; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={`relative block overflow-hidden bg-[#0B0912] ${className}`} aria-hidden="true">
      {broken
        ? <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-lavender bg-primary/15">{product.nameEn[0]}</span>
        : <img src={`/media/bots/${product.slug}-800.webp`} alt="" loading="eager" decoding="async" width={800} height={597}
            onError={() => setBroken(true)} className="absolute inset-0 w-full h-full object-cover" />}
    </span>
  );
}
