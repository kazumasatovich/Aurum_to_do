import { cx } from "@/components/ui/primitives";

/** Золотая орбиталь: ядро + три кольца с «спутниками». Чистый CSS 3D, работает до гидратации. */
export function Orbital({ size = 160, className }: { size?: number; className?: string }) {
  return (
    <div className={cx("o3d", className)} style={{ "--s": `${size}px` } as React.CSSProperties} aria-hidden>
      <div className="o3d-scene">
        <div className="o3d-glow" />
        <div className="o3d-world">
          <div className="o3d-ring o3d-ring--1"><span className="o3d-mote" /></div>
          <div className="o3d-ring o3d-ring--2"><span className="o3d-mote" /></div>
          <div className="o3d-ring o3d-ring--3"><span className="o3d-mote" /></div>
          <div className="o3d-core" />
        </div>
      </div>
    </div>
  );
}
