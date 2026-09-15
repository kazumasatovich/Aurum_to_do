/* eslint-disable @typescript-eslint/no-explicit-any */
// design/tokens.json → app/styles/tokens.css (CSS-переменные + Tailwind v4 @theme inline).
// Запуск: npm run tokens. Файл tokens.css генерируется — руками не править.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

type Tok = { $value: unknown; [k: string]: unknown };
const root = resolve(import.meta.dirname, "..");
const t = JSON.parse(readFileSync(resolve(root, "design/tokens.json"), "utf8"));
const v = (x: unknown): string => (x && typeof x === "object" && "$value" in (x as object) ? String((x as Tok).$value) : String(x));
const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

const themeVars = (theme: "dark" | "light") => {
  const c = t.color[theme];
  const out: string[] = [];
  const map: Record<string, string> = {
    bg0: "bg-0", bg1: "bg-1", surface1: "surface-1", surface2: "surface-2", surface3: "surface-3",
    border: "border", borderStrong: "border-strong", text: "text", textMuted: "text-muted", textSubtle: "text-subtle",
    accent: "accent", accentHover: "accent-hover", accentFg: "accent-fg", accentSoft: "accent-soft", accentText: "accent-text",
    beigeInk: "beige-ink", inkOnFill: "ink-on-fill", focus: "focus", selection: "selection",
    dangerFg: "danger-fg", dangerBg: "danger-bg", warningFg: "warning-fg", warningBg: "warning-bg", cautionFg: "caution-fg", cautionBg: "caution-bg",
    okFg: "ok-fg", okBg: "ok-bg", infoFg: "info-fg", infoBg: "info-bg",
    nebulaFg: "nebula-fg", nebulaBg: "nebula-bg", plasmaFg: "plasma-fg", plasmaBg: "plasma-bg", emberFg: "ember-fg", emberBg: "ember-bg", cometFg: "comet-fg", cometBg: "comet-bg", starFg: "star-fg", starBg: "star-bg",
    glassBg: "glass-bg", glassBorder: "glass-border", glassHighlight: "glass-highlight", glassFallback: "glass-fallback",
  };
  for (const [k, css] of Object.entries(map)) {
    const val = c[k] ?? (k === "accentText" ? c.accent : undefined);
    if (val !== undefined) out.push(`  --color-${css}: ${v(val)};`);
  }
  for (const [k, val] of Object.entries<any>(t.color.category)) {
    if (k.startsWith("$")) continue;
    out.push(`  --color-cat-${k}: ${theme === "light" ? val.ink : val.$value};`);
    out.push(`  --color-cat-${k}-fill: ${val.$value};`);
  }
  for (const [k, val] of Object.entries<any>(t.color.chart)) {
    if (k.startsWith("$")) continue;
    out.push(`  --color-chart-${k}: ${theme === "light" && val.lightValue ? val.lightValue : val.$value};`);
  }
  const sh = t.shadow;
  const s = theme === "dark" ? ["1", "2", "3"] : ["light1", "light2", "light3"];
  out.push(`  --shadow-1: ${v(sh[s[0]])};`, `  --shadow-2: ${v(sh[s[1]])};`, `  --shadow-3: ${v(sh[s[2]])};`, `  --shadow-glow: ${v(sh.glow)};`);
  out.push(`  --nebula: ${v(t.color.nebula[theme])};`);
  out.push(`  color-scheme: ${theme};`);
  return out.join("\n");
};

const shared: string[] = [];
for (const [k, val] of Object.entries<any>(t.space)) if (!k.startsWith("$")) shared.push(`  --space-${k}: ${v(val)};`);
for (const [k, val] of Object.entries<any>(t.radius)) shared.push(`  --radius-${k}: ${v(val)};`);
for (const [k, val] of Object.entries<any>(t.typography.size)) shared.push(`  --text-${k}: ${v(val)};`);
shared.push(`  --tracking-display: ${v(t.typography.tracking.display)};`, `  --tracking-caps: ${v(t.typography.tracking.caps)};`);
for (const [k, val] of Object.entries<any>(t.motion.duration)) shared.push(`  --duration-${kebab(k)}: ${v(val)};`);
shared.push(`  --ease-out: ${v(t.motion.ease.out)};`, `  --ease-in-out: ${v(t.motion.ease.inOut)};`);
shared.push(`  --glass-blur: ${v(t.glass.blur)};`, `  --glass-saturate: ${v(t.glass.saturate)};`);
shared.push(`  --rail-w: ${v(t.layout.rail.width)};`, `  --list-w: ${v(t.layout.listPane.width)};`, `  --sidebar-w: ${v(t.layout.sidebar.width)};`, `  --sidebar-w-collapsed: ${v(t.layout.sidebar.collapsed)};`, `  --content-max: ${v(t.layout.contentMax)};`, `  --cal-hour-h: ${v(t.layout.calendar.hourHeight)};`);
for (const [k, val] of Object.entries<any>(t.layout.z)) shared.push(`  --z-${k}: ${v(val)};`);

const colorNames = [
  "bg-0", "bg-1", "surface-1", "surface-2", "surface-3", "border", "border-strong", "text", "text-muted", "text-subtle",
  "accent", "accent-hover", "accent-fg", "accent-soft", "accent-text", "beige-ink", "ink-on-fill", "focus", "selection",
  "danger-fg", "danger-bg", "warning-fg", "warning-bg", "caution-fg", "caution-bg", "ok-fg", "ok-bg", "info-fg", "info-bg",
  "nebula-fg", "nebula-bg", "plasma-fg", "plasma-bg", "ember-fg", "ember-bg", "comet-fg", "comet-bg", "star-fg", "star-bg",
  "glass-bg", "glass-border", "glass-fallback",
  ...Object.keys(t.color.category).filter((k) => !k.startsWith("$")).flatMap((k) => [`cat-${k}`, `cat-${k}-fill`]),
  ...Object.keys(t.color.chart).filter((k) => !k.startsWith("$")).map((k) => `chart-${k}`),
];

const theme = [
  "@theme inline {",
  "  --color-*: initial;",
  ...colorNames.map((n) => `  --color-${n}: var(--color-${n});`),
  "  --radius-*: initial;",
  ...Object.keys(t.radius).map((k) => `  --radius-${k}: var(--radius-${k});`),
  "  --shadow-*: initial;",
  "  --shadow-1: var(--shadow-1);", "  --shadow-2: var(--shadow-2);", "  --shadow-3: var(--shadow-3);", "  --shadow-glow: var(--shadow-glow);",
  "  --font-display: var(--font-manrope), var(--font-inter), system-ui, sans-serif;",
  "  --font-sans: var(--font-inter), system-ui, sans-serif;",
  "  --font-mono: var(--font-jetbrains), ui-monospace, monospace;",
  "  --text-*: initial;",
  ...Object.keys(t.typography.size).map((k) => `  --text-${k}: var(--text-${k});`),
  "  --ease-out: var(--ease-out);", "  --ease-in-out: var(--ease-in-out);",
  "  --tracking-display: var(--tracking-display);", "  --tracking-caps: var(--tracking-caps);",
  "}",
].join("\n");

const css = `/* GENERATED from design/tokens.json by scripts/build-tokens.ts — do not edit by hand. */
:root, [data-theme="dark"] {
${themeVars("dark")}
${shared.join("\n")}
}
[data-theme="light"] {
${themeVars("light")}
}
${theme}
`;
mkdirSync(resolve(root, "app/styles"), { recursive: true });
writeFileSync(resolve(root, "app/styles/tokens.css"), css);
console.log(`tokens.css: ${css.split("\n").length} lines, ${colorNames.length} color utilities`);
