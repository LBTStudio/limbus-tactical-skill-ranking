// UI inventory for index.html (single-file app). Prints counts only; no product edits.
import { readFileSync } from "node:fs";
const src = readFileSync("index.html", "utf8");

// isolate the <style> block(s)
const styleBlocks = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]);
const css = styleBlocks.join("\n");
console.log("style blocks:", styleBlocks.length, "bytes:", css.length);

const count = (re, label, src2 = css) => {
  const n = (src2.match(re) || []).length;
  console.log(label + ":", n);
  return n;
};

count(/:root\s*\{/, "root blocks");
count(/--[a-z][a-z0-9-]*\s*:/g, "custom properties (defined)");
count(/var\(--/g, "var() usages");
count(/@media/g, "media queries");
console.log("  breakpoints:", [...new Set([...css.matchAll(/@media[^{]*\((?:max|min)-width\s*:\s*([\d.]+px)/g)].map(m => m[1]))].join(", "));
count(/@keyframes/g, "keyframes");
console.log("  keyframe names:", [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]).join(", "));
count(/transition\s*:/g, "transition declarations");
count(/transition-duration\s*:/g, "transition-duration declarations");
count(/animation\s*:/g, "animation shorthand usages");
count(/prefers-reduced-motion/g, "reduced-motion blocks");
count(/:focus-visible/g, "focus-visible rules");
count(/:hover/g, "hover rules");
count(/:active/g, "active rules");
count(/!important/g, "!important");
count(/px;/g, "px values (rough)");

// structural
count(/<button/g, "<button>", src);
count(/<input/g, "<input>", src);
count(/<select/g, "<select>", src);
count(/<details/g, "<details>", src);
count(/aria-/g, "aria-* attributes", src);
count(/<label/g, "<label>", src);
count(/title="/g, "title= tooltips", src);

// sticky / overflow patterns
count(/position:\s*sticky/g, "position:sticky");
count(/overflow(-x)?:\s*auto/g, "overflow auto");
count(/scrollbar/g, "scrollbar rules");

// font stacks
console.log("font-family declarations:", [...css.matchAll(/font-family\s*:\s*([^;]+);/g)].map(m => m[1].trim().slice(0, 60)));

// color tokens in :root
const rootBlock = css.match(/:root\s*\{[\s\S]*?\}/)?.[0] || "";
const colorVars = [...rootBlock.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].filter(m => /#|rgb|hsl/.test(m[2]));
console.log("\n:root color tokens (" + colorVars.length + "):");
for (const m of colorVars) console.log("  " + m[1] + " = " + m[2].trim());

// hard-coded colors outside :root
const hexOutside = [...css.replace(rootBlock, "").matchAll(/#[0-9a-fA-F]{3,8}\b/g)];
console.log("\nraw hex colors outside :root:", hexOutside.length);
const hexCounts = {};
for (const m of hexOutside) hexCounts[m[0].toLowerCase()] = (hexCounts[m[0].toLowerCase()] || 0) + 1;
console.log("  top:", Object.entries(hexCounts).sort((a,b)=>b[1]-a[1]).slice(0, 12).map(([k,v])=>k+"×"+v).join(", "));
