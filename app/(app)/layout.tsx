import { FocusWidget } from "@/components/focus/FocusWidget";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Rail } from "@/components/shell/Rail";
import { MobileNav } from "@/components/shell/Sidebar";

/** Шелл «Noir»: рельса разделов слева, дальше раздел сам решает — две панели (список + контент) или одна. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="app-shell">
      <Rail />
      <div className="app-main">{children}</div>
      <MobileNav />
      <CommandPalette />
      <FocusWidget />
    </div>
  );
}
