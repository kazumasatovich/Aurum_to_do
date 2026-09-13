import { chromium } from "@playwright/test";
const url = process.argv[2] ?? "http://localhost:3211/today";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 823 } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
await cdp.send("Profiler.start");
await page.goto(url, { waitUntil: "load" });
await page.waitForTimeout(3000);
const { profile } = await cdp.send("Profiler.stop");
await browser.close();
// self time per node
const byNode = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map();
const dt = profile.timeDeltas; const samples = profile.samples;
for (let i = 0; i < samples.length; i++) self.set(samples[i], (self.get(samples[i]) ?? 0) + (dt[i] ?? 0));
const agg = new Map();
for (const [id, t] of self) {
  const n = byNode.get(id); const cf = n.callFrame;
  const key = `${(cf.url || "(native)").split("/").pop().slice(0, 28)} :: ${cf.functionName || "(anon)"}`;
  agg.set(key, (agg.get(key) ?? 0) + t);
}
const total = [...self.values()].reduce((a, b) => a + b, 0);
console.log("total sampled ms", Math.round(total / 1000));
const byUrl = new Map();
for (const [k, t] of agg) { const u = k.split(" :: ")[0]; byUrl.set(u, (byUrl.get(u) ?? 0) + t); }
console.log("\n# by script"); for (const [u, t] of [...byUrl].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(String(Math.round(t / 1000)).padStart(6), "ms", u);
console.log("\n# by function"); for (const [k, t] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(String(Math.round(t / 1000)).padStart(6), "ms", k);
