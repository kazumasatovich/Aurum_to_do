import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aurum — расписание, дедлайны, финансы",
    short_name: "Aurum",
    description: "Пары ЛЭТИ, дедлайны, календарь и финансовый планер в одном месте. Работает офлайн.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#1A1614",
    theme_color: "#1A1614",
    lang: "ru",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Мой день", url: "/today", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Финансы", url: "/finance", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
