/** Violet light beams fanning down from the top edge of the nearest positioned parent. Pure CSS. */
export default function Beams({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`pg-beams ${className}`} />;
}
