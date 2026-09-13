// Прокси 3212 → 3211, задерживает JS-чанки на N мс — имитация реальной сети для Lighthouse на localhost.
import http from "node:http";
const delay = Number(process.argv[2] ?? 120);
http.createServer((req, res) => {
  const wait = /\/_next\/static\/chunks\/.*\.js/.test(req.url) ? delay : 0;
  setTimeout(() => {
    const p = http.request({ host: "localhost", port: 3211, path: req.url, method: req.method, headers: req.headers }, (u) => { res.writeHead(u.statusCode, u.headers); u.pipe(res); });
    req.pipe(p);
  }, wait);
}).listen(3212, () => console.log("proxy on 3212, js delay", delay));
