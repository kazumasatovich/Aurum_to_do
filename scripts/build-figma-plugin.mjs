// Собирает figma-plugin/code.js: подставляет payload переменных (design/tokens.json) в code.template.js.
//   node scripts/figma-variables-payload.mjs > .figma-payload.json && node scripts/build-figma-plugin.mjs
import { readFileSync, writeFileSync } from "node:fs";
const payload = readFileSync(new URL("../.figma-payload.json", import.meta.url), "utf8");
const tpl = readFileSync(new URL("../figma-plugin/code.template.js", import.meta.url), "utf8");
writeFileSync(new URL("../figma-plugin/code.js", import.meta.url), tpl.replace("__PAYLOAD__", payload.trim()));
console.error("figma-plugin/code.js written");
