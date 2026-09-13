// Web Worker: первичное сидирование IndexedDB вне главного потока (парсинг JSON + bulkPut ~300 строк).
import { ensureSeeded } from "./seed";

self.onmessage = async () => {
  try { const seeded = await ensureSeeded(); self.postMessage({ ok: true, seeded }); }
  catch (e) { self.postMessage({ ok: false, error: String(e) }); }
};
