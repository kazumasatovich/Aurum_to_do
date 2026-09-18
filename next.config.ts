import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
// AURUM_TARGET=native — статический экспорт в out/ для Electron (Windows) и Capacitor (Android): без сервера, без /api/*, без headers().
const native = process.env.AURUM_TARGET === "native";
// CSP без внешних скриптов: local-first, шрифты и иконки — свои. 'unsafe-inline' нужен инлайн-скриптам Next и inline-стилям Recharts;
// 'unsafe-eval' — только dev (HMR). Google Calendar (v1) добавит connect-src к googleapis. api.anthropic.com — ментор с ключом на устройстве.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://icons.duckduckgo.com",
  "font-src 'self' data:",
  "connect-src 'self' https://www.googleapis.com https://oauth2.googleapis.com https://api.anthropic.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "X-Frame-Options", value: "DENY" },
  ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = native
  ? {
      output: "export",
      images: { unoptimized: true },
      // route.ts (только .ts) исключаем: в экспорте нет сервера, POST-обработчик сломал бы сборку; страницы/лейауты — .tsx
      pageExtensions: ["tsx"],
      env: { NEXT_PUBLIC_AURUM_TARGET: "native" },
    }
  : {
      async headers() {
        return [
          { source: "/(.*)", headers: securityHeaders },
          // service worker: без кэша и с правом контролировать корень
          { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
        ];
      },
    };

export default nextConfig;
