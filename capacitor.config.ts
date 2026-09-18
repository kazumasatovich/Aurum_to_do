import type { CapacitorConfig } from "@capacitor/cli";

// Android-оболочка над статическим экспортом Next (out/). Данные — IndexedDB WebView в песочнице приложения, переживают перезапуск.
const config: CapacitorConfig = {
  appId: "ru.aurum.planner",
  appName: "Aurum",
  webDir: "out",
  backgroundColor: "#000000",
  android: { allowMixedContent: false, backgroundColor: "#000000" },
  server: { androidScheme: "https" },
  // edge-to-edge (Android 15+): Capacitor выставляет env(safe-area-inset-*), шелл берёт их в globals.css; DARK = светлые иконки статус-бара на чёрном
  plugins: { SystemBars: { insetsHandling: "css", style: "DARK" } },
};

export default config;
