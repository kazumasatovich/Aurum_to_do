import { redirect } from "next/navigation";
import { ClientRedirect } from "@/components/shell/ClientRedirect";

export default function Home() {
  // В нативной сборке (static export) серверного редиректа нет: Capacitor отдаёт index.html на любой путь без расширения,
  // поэтому корень — клиентский переход, который не зациклится, если уже на /today.
  if (process.env.NEXT_PUBLIC_AURUM_TARGET === "native") return <ClientRedirect to="/today" />;
  redirect("/today");
}
