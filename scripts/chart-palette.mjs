// Подбор палитры диаграмм из OKLCH (L/C по требованиям dataviz-валидатора) → sRGB hex.
//   node scripts/chart-palette.mjs
const oklchToRgb = (L, C, hDeg) => {
  const h = (hDeg * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, bb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const gam = (c) => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(1, v)); };
  return "#" + [r, g, bb].map((c) => Math.round(gam(c) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
};
// порядок серий фиксирован: amber, blue, green, purple, teal, terracotta (соседи различимы для CVD)
const hues = { amber: [72, 0.66], blue: [250, 0.58], green: [150, 0.62], purple: [325, 0.60], teal: [200, 0.64], terracotta: [35, 0.56] };
const modes = { dark: { dL: 0, C: 0.135 }, light: { dL: -0.1, C: 0.135 } };
for (const [mode, { dL, C }] of Object.entries(modes)) {
  const out = Object.fromEntries(Object.entries(hues).map(([k, [h, L]]) => [k, oklchToRgb(L + dL, C, h)]));
  console.log(mode, JSON.stringify(out), Object.values(out).join(","));
}
