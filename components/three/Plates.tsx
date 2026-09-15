import { cx } from "@/components/ui/primitives";

// Цвета IPF: зелёный 10 · жёлтый 15 · синий 20 · красный 25 — тяжёлые ближе к центру.
const STACK: { tone: "red" | "blue" | "yellow" | "green" | "iron"; p: number; z: number }[] = [
  { tone: "green", p: 0.6, z: -34 },
  { tone: "yellow", p: 0.74, z: -20 },
  { tone: "blue", p: 0.88, z: -6 },
  { tone: "red", p: 1, z: 8 },
  { tone: "blue", p: 0.88, z: 22 },
  { tone: "green", p: 0.6, z: 34 },
];

/** Гриф с блинами в цветах IPF: диски разного диаметра на оси Z, медленный поворот. */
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
