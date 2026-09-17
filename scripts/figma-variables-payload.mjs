// Генерирует payload для синка design/tokens.json → Figma Variables (через MCP use_figma).
//   node scripts/figma-variables-payload.mjs > .figma-payload.json
// На тарифе Starter у коллекции только 1 режим, поэтому семантика раскладывается
// в две коллекции: «Color · Dark» и «Color · Light». Примитивы — «Primitives».
import { readFileSync } from "node:fs";

const t = JSON.parse(readFileSync(new URL("../design/tokens.json", import.meta.url), "utf8"));
const v = (x) => (x && typeof x === "object" && "$value" in x ? x.$value : x);

const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/[\s_]+/g, "-").toLowerCase();

// ---------- Primitives (hidden, scopes []) ----------
const primitives = [];
for (const [k, val] of Object.entries(t.color.brand)) if (!k.startsWith("$")) primitives.push({ name: `brand/${kebab(k)}`, value: v(val) });
// сплошные значения из тем, без rgba/градиентов
const solid = (x) => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x);
for (const theme of ["dark", "light"]) {
  for (const [k, val] of Object.entries(t.color[theme])) {
    if (solid(v(val))) primitives.push({ name: `${theme}/${kebab(k)}`, value: v(val) });
  }
}
for (const [k, val] of Object.entries(t.color.category)) {
  if (k.startsWith("$")) continue;
  primitives.push({ name: `category/${k}`, value: val.$value });
  primitives.push({ name: `category/${k}-ink`, value: val.ink });
}
for (const [k, val] of Object.entries(t.color.chart)) {
  if (k.startsWith("$")) continue;
  if (solid(val.$value)) primitives.push({ name: `chart/${k}`, value: val.$value });
}
// дедуп по имени
const seen = new Set();
const prims = primitives.filter((p) => (seen.has(p.name) ? false : (seen.add(p.name), true)));

// ---------- Semantic per theme ----------
const semanticFor = (theme) => {
  const out = [];
  const src = t.color[theme];
  const get = (k) => (src[k] ? v(src[k]) : undefined);
  const push = (name, key, scopes, cssVar, fallbackKey) => {
    let value = get(key);
    if (value === undefined && fallbackKey) value = get(fallbackKey);
    if (value === undefined) return;
    const aliasPrim = solid(value) ? `${theme}/${kebab(key)}` : null;
    out.push({ name, value, alias: aliasPrim && prims.some((p) => p.name === aliasPrim) ? aliasPrim : null, scopes, css: `var(--color-${cssVar})` });
  };
  const F = ["FRAME_FILL", "SHAPE_FILL"], T = ["TEXT_FILL"], S = ["STROKE_COLOR"], FS = ["FRAME_FILL", "SHAPE_FILL", "STROKE_COLOR"];
  push("bg/0", "bg0", F, "bg-0"); push("bg/1", "bg1", F, "bg-1");
  push("surface/1", "surface1", F, "surface-1"); push("surface/2", "surface2", F, "surface-2"); push("surface/3", "surface3", F, "surface-3");
  push("border/default", "border", S, "border"); push("border/strong", "borderStrong", S, "border-strong");
  push("text/primary", "text", T, "text"); push("text/muted", "textMuted", T, "text-muted"); push("text/subtle", "textSubtle", T, "text-subtle");
  push("accent/default", "accent", FS, "accent"); push("accent/hover", "accentHover", FS, "accent-hover");
  push("accent/fg", "accentFg", T, "accent-fg"); push("accent/soft", "accentSoft", F, "accent-soft");
  push("accent/text", "accentText", T, "accent-text", "accent");
  push("beige/ink", "beigeInk", T, "beige-ink"); push("ink/on-fill", "inkOnFill", T, "ink-on-fill");
  for (const s of ["nebula", "plasma", "ember", "comet", "star"]) {
    push(`${s}/fg`, `${s}Fg`, [...T, ...S, ...F], `${s}-fg`); push(`${s}/bg`, `${s}Bg`, F, `${s}-bg`);
  }
  push("focus/ring", "focus", S, "focus"); push("selection/bg", "selection", F, "selection");
  for (const s of ["danger", "warning", "caution", "ok", "info"]) {
    push(`${s}/fg`, `${s}Fg`, [...T, ...S], `${s}-fg`); push(`${s}/bg`, `${s}Bg`, F, `${s}-bg`);
  }
  push("glass/bg", "glassBg", F, "glass-bg"); push("glass/border", "glassBorder", S, "glass-border"); push("glass/fallback", "glassFallback", F, "glass-fallback");
  for (const [k, val] of Object.entries(t.color.category)) {
    if (k.startsWith("$")) continue;
    const value = theme === "light" ? val.ink : val.$value;
    out.push({ name: `category/${k}`, value, alias: `category/${k}${theme === "light" ? "-ink" : ""}`, scopes: [...T, ...FS], css: `var(--color-cat-${k})` });
    out.push({ name: `category/${k}-fill`, value: val.$value, alias: `category/${k}`, scopes: FS, css: `var(--color-cat-${k}-fill)` });
  }
  for (const [k, val] of Object.entries(t.color.chart)) {
    if (k.startsWith("$")) continue;
    const value = theme === "light" && val.lightValue ? val.lightValue : val.$value;
    out.push({ name: `chart/${k}`, value, alias: solid(value) ? `chart/${k}` : null, scopes: FS, css: `var(--color-chart-${k})` });
  }
  return out;
};

// ---------- Space / radius / layout (FLOAT) ----------
const floats = [];
for (const [k, val] of Object.entries(t.space)) if (!k.startsWith("$")) floats.push({ name: `space/${k}`, value: parseFloat(v(val)), scopes: ["GAP", "WIDTH_HEIGHT"], css: `var(--space-${k})` });
for (const [k, val] of Object.entries(t.radius)) floats.push({ name: `radius/${k}`, value: parseFloat(v(val)), scopes: ["CORNER_RADIUS"], css: `var(--radius-${k})` });
floats.push({ name: "layout/sidebar", value: parseFloat(v(t.layout.sidebar.width)), scopes: ["WIDTH_HEIGHT"], css: "var(--sidebar-w)" });
floats.push({ name: "layout/sidebar-collapsed", value: parseFloat(v(t.layout.sidebar.collapsed)), scopes: ["WIDTH_HEIGHT"], css: "var(--sidebar-w-collapsed)" });
floats.push({ name: "layout/hour-height", value: parseFloat(v(t.layout.calendar.hourHeight)), scopes: ["WIDTH_HEIGHT"], css: "var(--cal-hour-h)" });
floats.push({ name: "layout/rail", value: parseFloat(v(t.layout.rail.width)), scopes: ["WIDTH_HEIGHT"], css: "var(--rail-w)" });
floats.push({ name: "layout/list-pane", value: parseFloat(v(t.layout.listPane.width)), scopes: ["WIDTH_HEIGHT"], css: "var(--list-w)" });

// ---------- Typography ----------
const typo = [];
const px = (rem) => Math.round(parseFloat(rem) * 16);
for (const [k, val] of Object.entries(t.typography.size)) typo.push({ name: `size/${k}`, type: "FLOAT", value: px(v(val)), scopes: ["FONT_SIZE"], css: `var(--text-${k})` });
typo.push({ name: "family/display", type: "STRING", value: "Manrope", scopes: ["FONT_FAMILY"], css: "var(--font-display)" });
typo.push({ name: "family/body", type: "STRING", value: "Inter", scopes: ["FONT_FAMILY"], css: "var(--font-body)" });
typo.push({ name: "family/mono", type: "STRING", value: "JetBrains Mono", scopes: ["FONT_FAMILY"], css: "var(--font-mono)" });

const payload = { primitives: prims, dark: semanticFor("dark"), light: semanticFor("light"), floats, typo };
process.stdout.write(JSON.stringify(payload));
console.error(`primitives=${prims.length} dark=${payload.dark.length} light=${payload.light.length} floats=${floats.length} typo=${typo.length}`);
