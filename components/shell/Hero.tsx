import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/primitives";

/** Герой экрана: стеклянная плашка с аурой (LCP-картинка, грузится с приоритетом) и 3D-объектом справа.
    Считается за одну из трёх glass-поверхностей экрана. */
export function Hero({ children, art, className }: { children: ReactNode; art?: ReactNode; className?: string }) {
  return (
    <section className={cx("hero glass flex items-center justify-between gap-4 px-5 py-4 md:px-6 md:py-5", className)}>
      <Image src="/hero/aura.webp" alt="" width={720} height={270} priority unoptimized className="hero-aura" />
      <div className="min-w-0 flex-1">{children}</div>
      {art}
    </section>
  );
}
