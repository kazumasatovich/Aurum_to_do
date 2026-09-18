"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Клиентский редирект для статического экспорта: только если путь ещё не тот, куда ведём. */
export function ClientRedirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => { if (window.location.pathname.replace(/\/$/, "") !== to) router.replace(to); }, [router, to]);
  return null;
}
