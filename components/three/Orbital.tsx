import { cx } from "@/components/ui/primitives";

/** Планета-гигант с полосами (фиолет · индиго · маджента), золотое кольцо, красная луна на своей орбите, искры-звёзды. Чистый CSS 3D. */
export function Orbital({ size = 160, className }: { size?: number; className?: string }) {
  return (
    <div className={cx("o3d", className)} style={{ "--s": `${size}px` } as React.CSSProperties} aria-hidden>
      <div className="o3d-scene">
        <div className="o3d-glow" />
        <div className="o3d-stars"><i /><i /><i /><i /><i /><i /></div>
        <div className="o3d-world">
          <div className="o3d-ring o3d-ring--main" />
          <div className="o3d-orbit"><span className="o3d-moon" /></div>
          <div className="o3d-planet"><span className="o3d-bands" /><span className="o3d-shade" /><span className="o3d-atmo" /></div>
        </div>
      </div>
    </div>
  );
}
