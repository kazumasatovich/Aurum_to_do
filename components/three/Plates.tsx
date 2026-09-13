import { cx } from "@/components/ui/primitives";

const STACK: { tone: "gold" | "accent" | "iron"; p: number; z: number }[] = [
  { tone: "iron", p: 0.62, z: -30 },
  { tone: "accent", p: 0.8, z: -16 },
  { tone: "gold", p: 1, z: 0 },
  { tone: "accent", p: 0.8, z: 16 },
  { tone: "iron", p: 0.62, z: 30 },
];

/** Гриф с блинами: диски разного диаметра на оси Z, медленный поворот. */
export function Plates({ size = 88, className }: { size?: number; className?: string }) {
  return (
    <div className={cx("plates", className)} style={{ "--s": `${size}px` } as React.CSSProperties} aria-hidden>
      <div className="plates-rig">
        <div className="plates-bar" />
        {STACK.map((s, i) => (
          <div key={i} className={cx("plate", `plate--${s.tone}`)} style={{ "--p": `${Math.round(size * s.p)}px`, transform: `translateZ(${s.z}px)` } as React.CSSProperties}>
            <i /><i /><i />
          </div>
        ))}
      </div>
    </div>
  );
}
