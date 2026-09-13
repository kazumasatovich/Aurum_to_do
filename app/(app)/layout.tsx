import { FocusWidget } from "@/components/focus/FocusWidget";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Sidebar } from "@/components/shell/Sidebar";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <CommandPalette />
      <FocusWidget />
      <main className="mx-auto max-w-[var(--content-max)] overflow-x-clip px-4 pb-24 pt-4 md:pb-8 md:pl-[calc(var(--sidebar-w)+2rem)] md:pr-8 md:pt-6">{children}</main>
    </div>
  );
}
