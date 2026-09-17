// Печатает 4 JS-скрипта для use_figma (Phase 1: Foundations) на основе .figma-payload.json.
//   node scripts/figma-variables-scripts.mjs <outDir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const payload = JSON.parse(readFileSync(new URL("../.figma-payload.json", import.meta.url), "utf8"));
const outDir = process.argv[2] || ".";
mkdirSync(outDir, { recursive: true });

const helpers = `
function toRGBA(s) {
  s = String(s).trim();
  if (s.startsWith('#')) { const h = s.slice(1); return { r: parseInt(h.slice(0,2),16)/255, g: parseInt(h.slice(2,4),16)/255, b: parseInt(h.slice(4,6),16)/255, a: h.length === 8 ? parseInt(h.slice(6,8),16)/255 : 1 }; }
  const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) throw new Error('bad color ' + s);
  const p = m[1].split(',').map(x => parseFloat(x));
  return { r: p[0]/255, g: p[1]/255, b: p[2]/255, a: p.length > 3 ? p[3] : 1 };
}
async function getOrCreateCollection(name, modeName) {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  let c = all.find(x => x.name === name);
  if (!c) { c = figma.variables.createVariableCollection(name); c.renameMode(c.modes[0].modeId, modeName); }
  return c;
}
async function varIndex() {
  const idx = {};
  for (const v of await figma.variables.getLocalVariablesAsync()) idx[v.variableCollectionId + '::' + v.name] = v;
  return idx;
}
`;

// 1) Primitives
const s1 = `${helpers}
const P = ${JSON.stringify(payload.primitives)};
const col = await getOrCreateCollection('Primitives', 'Value');
const modeId = col.modes[0].modeId;
const idx = await varIndex();
const created = [], updated = [];
for (const p of P) {
  let v = idx[col.id + '::' + p.name];
  if (!v) { v = figma.variables.createVariable(p.name, col, 'COLOR'); created.push(v.id); } else updated.push(v.id);
  v.setValueForMode(modeId, toRGBA(p.value));
  v.scopes = [];
}
const keep = new Set(P.map(p => p.name)); let removed = 0;
for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === col.id && !keep.has(v.name)) { v.remove(); removed++; }
return { collectionId: col.id, modeId, created: created.length, updated: updated.length, removed };
`;

// 2/3) Semantic (dark / light)
const semantic = (theme, title) => `${helpers}
const S = ${JSON.stringify(payload[theme])};
const prims = await getOrCreateCollection('Primitives', 'Value');
const col = await getOrCreateCollection('${title}', '${theme === "dark" ? "Dark" : "Light"}');
const modeId = col.modes[0].modeId;
const idx = await varIndex();
const created = [], updated = [], aliased = [], raw = [];
for (const s of S) {
  let v = idx[col.id + '::' + s.name];
  if (!v) { v = figma.variables.createVariable(s.name, col, 'COLOR'); created.push(v.id); } else updated.push(v.id);
  const prim = s.alias ? idx[prims.id + '::' + s.alias] : null;
  if (prim) { v.setValueForMode(modeId, { type: 'VARIABLE_ALIAS', id: prim.id }); aliased.push(s.name); }
  else { v.setValueForMode(modeId, toRGBA(s.value)); raw.push(s.name); }
  v.scopes = s.scopes;
  v.setVariableCodeSyntax('WEB', s.css);
}
const keep = new Set(S.map(s => s.name)); let removed = 0;
for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === col.id && !keep.has(v.name)) { v.remove(); removed++; }
return { collectionId: col.id, modeId, created: created.length, updated: updated.length, aliased: aliased.length, raw, removed };
`;

// 4) Floats + typography
const s4 = `${helpers}
const F = ${JSON.stringify(payload.floats)};
const T = ${JSON.stringify(payload.typo)};
const space = await getOrCreateCollection('Space', 'Value');
const typo = await getOrCreateCollection('Typography', 'Value');
const idx = await varIndex();
let created = 0, updated = 0;
for (const f of F) {
  let v = idx[space.id + '::' + f.name];
  if (!v) { v = figma.variables.createVariable(f.name, space, 'FLOAT'); created++; } else updated++;
  v.setValueForMode(space.modes[0].modeId, f.value); v.scopes = f.scopes; v.setVariableCodeSyntax('WEB', f.css);
}
for (const t of T) {
  let v = idx[typo.id + '::' + t.name];
  if (!v) { v = figma.variables.createVariable(t.name, typo, t.type); created++; } else updated++;
  v.setValueForMode(typo.modes[0].modeId, t.value); v.scopes = t.scopes; v.setVariableCodeSyntax('WEB', t.css);
}
return { spaceId: space.id, typoId: typo.id, created, updated };
`;

writeFileSync(join(outDir, "figma-1-primitives.js"), s1);
writeFileSync(join(outDir, "figma-2-dark.js"), semantic("dark", "Color · Dark"));
writeFileSync(join(outDir, "figma-3-light.js"), semantic("light", "Color · Light"));
writeFileSync(join(outDir, "figma-4-space-typo.js"), s4);
console.error("written:", [s1, semantic("dark", "x"), semantic("light", "x"), s4].map((s) => s.length));
