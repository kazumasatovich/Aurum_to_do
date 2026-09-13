import { cx } from "@/components/ui/primitives";

const SLICES = 6;

/** Вращающаяся монета: две грани + «ребро» из тонких срезов вдоль Z. */
export function Coin({ size = 72, symbol = "₽", className }: { size?: number; symbol?: string; className?: string }) {
  const d = Math.max(5, Math.round(size / 10));
  return (
    <div className={cx("coin", className)} style={{ "--s": `${size}px`, "--d": `${d}px` } as React.CSSProperties} aria-hidden>
      <div className="coin-body">
        {Array.from({ length: SLICES }, (_, i) => (
          <div key={i} className="coin-slice" style={{ transform: `translateZ(${(-d / 2) + (d / (SLICES - 1)) * i}px)` }} />
        ))}
        <div className="coin-face coin-face--front">{symbol}</div>
        <div className="coin-face coin-face--back">{symbol}</div>
      </div>
    </div>
  );
}
