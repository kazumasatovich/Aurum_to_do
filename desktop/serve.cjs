// Отдача статического экспорта по схеме app://aurum/… — общая часть main.cjs (приложение) и restore.cjs (восстановление бэкапа).
const { protocol } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const APP_DIR = path.join(__dirname, "app");
const SCHEME = "app";
const ORIGIN = `${SCHEME}://aurum`;

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8", ".map": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".gif": "image/gif",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm", ".ics": "text/calendar",
};
// Та же CSP, что отдаёт Next-сервер в вебе, плюс api.anthropic.com для ментора с ключом на устройстве.
const CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://icons.duckduckgo.com", "font-src 'self' data:",
  "connect-src 'self' https://api.anthropic.com", "worker-src 'self' blob:", "manifest-src 'self'",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join("; ");

/** Вызывать до app.whenReady(): схема со статусом «как https» (fetch, cookies-less storage, service worker не нужен). */
function registerScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
}

/** /today → today.html, /today/ → today/index.html, /x.txt → x.txt; за пределы APP_DIR не выпускаем. */
function resolveFile(urlStr) {
  let p;
  try { p = decodeURIComponent(new URL(urlStr).pathname); } catch { return null; }
  if (!p || p === "/") p = "/index.html";
  const trimmed = p.replace(/\/+$/, "");
  const candidates = [p, `${trimmed}.html`, path.posix.join(trimmed || "/", "index.html")];
  for (const c of candidates) {
    const f = path.normalize(path.join(APP_DIR, c));
    if (!f.startsWith(APP_DIR + path.sep)) continue;
    try { if (fs.statSync(f).isFile()) return f; } catch { /* нет такого файла — следующий кандидат */ }
  }
  return null;
}

function serve(request) {
  const file = resolveFile(request.url) ?? path.join(APP_DIR, "404.html");
  const ext = path.extname(file).toLowerCase();
  const headers = { "content-type": MIME[ext] ?? "application/octet-stream", "cache-control": ext === ".html" || ext === ".txt" ? "no-cache" : "public, max-age=31536000, immutable" };
  if (ext === ".html") headers["content-security-policy"] = CSP;
  const status = file.endsWith("404.html") && !request.url.endsWith("404.html") ? 404 : 200;
  return new Response(fs.createReadStream(file), { status, headers });
}

/** После app.whenReady(). */
const installProtocol = () => protocol.handle(SCHEME, serve);

module.exports = { APP_DIR, SCHEME, ORIGIN, registerScheme, installProtocol, resolveFile, serve };
