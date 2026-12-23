/**
 * Structural audit for the Veloria Apparel static site.
 * Usage: node tools/audit.mjs
 * Exit code 1 when any check fails.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const notes = [];

const PAGES = ["index.html", "services.html", "culture.html", "news.html", "contact.html", "privacy.html", "terms.html"];

const VERBATIM = {
  name: "Veloria Apparel Co., Limited",
  address: "ROOM 18 2/F, TUSPARK, 118 WAI YIP STREET, KWUN TONG, HONG KONG",
  domain: "weiluoyafs.com",
  support: "support@weiluoyafs.com",
  account: "baojiahao@weiluoyafs.com",
  scope:
    "Wholesale, retail and import &amp; export of garments, shoes, hats, leather goods, textiles and general merchandise; garment design and product development; brand operation planning; marketing consultation; supply chain management.",
};

const SCOPE_RAW = VERBATIM.scope.replace(/&amp;/g, "&");

/* ------------------------------- sprite ids ------------------------------- */
const sprite = fs.readFileSync(path.join(ROOT, "images", "sprite.svg"), "utf8");
const spriteIds = new Set([...sprite.matchAll(/<symbol[^>]*id="([^"]+)"/g)].map((m) => m[1]));
notes.push(`sprite symbols: ${spriteIds.size}`);

/* ------------------------------- per page ------------------------------- */
const allUseRefs = new Set();
const allImgs = new Set();
const allInternalLinks = new Set();

for (const page of PAGES) {
  const file = path.join(ROOT, page);
  if (!fs.existsSync(file)) {
    problems.push(`${page}: MISSING FILE`);
    continue;
  }
  const html = fs.readFileSync(file, "utf8");
  const fail = (msg) => problems.push(`${page}: ${msg}`);

  // scripts
  const scripts = [...html.matchAll(/<script\b[^>]*>/gi)].map((m) => m[0]);
  if (scripts.length !== 1) fail(`expected exactly 1 <script>, found ${scripts.length}`);
  if (scripts[0] && !/src="js\/main\.js"/.test(scripts[0])) fail(`script tag is not js/main.js -> ${scripts[0]}`);
  if (/<script\b(?![^>]*src=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(html)) fail("inline <script> body present");

  // styles
  if (/<style\b/i.test(html)) fail("inline <style> block present");
  const styleAttrs = [...html.matchAll(/\sstyle\s*=/gi)].length;
  if (styleAttrs) fail(`${styleAttrs} inline style attribute(s)`);

  // inline svg shapes
  const svgShapes = [...html.matchAll(/<svg\b[^>]*>([\s\S]*?)<\/svg>/gi)]
    .flatMap((m) => m[1].match(/<(path|circle|rect|polygon|ellipse|line|polyline)\b/gi) || []);
  if (svgShapes.length) fail(`inline SVG shape markup: ${svgShapes.length}`);

  // shared blocks
  if (!/<header id="site-header"><\/header>/.test(html)) fail("missing header placeholder");
  if (!/<footer id="site-footer"><\/footer>/.test(html)) fail("missing footer placeholder");
  if (!/<link rel="stylesheet" href="css\/style\.css">/.test(html)) fail("missing stylesheet link");

  // seo
  const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const expectCanon = page === "index.html" ? "https://weiluoyafs.com/" : `https://weiluoyafs.com/${page}`;
  if (canonical !== expectCanon) fail(`canonical "${canonical}" != "${expectCanon}"`);
  if (/index\.html/.test(canonical || "")) fail("canonical contains index.html");

  // stale data
  if (/hkheng/i.test(html)) fail("contains stale placeholder 'hkheng'");
  if (/<title>([\s\S]*?)<\/title>/.test(html) && !/Veloria/i.test(html.match(/<title>([\s\S]*?)<\/title>/)[1])) {
    fail("title does not mention Veloria");
  }

  // verbatim data (pages that must carry it) — whitespace normalised
  const flat = html.replace(/\s+/g, " ");
  const needScope = ["index.html", "services.html", "privacy.html", "terms.html"];
  if (needScope.includes(page)) {
    const hasScope = flat.includes(VERBATIM.scope) || flat.includes(SCOPE_RAW);
    if (!hasScope) fail("business scope sentence not found verbatim");
  }
  if (page === "contact.html") {
    if (!flat.includes(VERBATIM.name)) fail("missing company name");
    if (!flat.includes(VERBATIM.address)) fail("missing address");
    if (!flat.includes(VERBATIM.support)) fail("missing support email");
    if (!flat.includes(VERBATIM.account)) fail("missing key account email");
    if (!flat.includes(VERBATIM.domain)) fail("missing domain");
  }

  // sprite refs
  for (const m of html.matchAll(/<use href="#([^"]+)"/g)) allUseRefs.add(m[1]);

  // images
  for (const m of html.matchAll(/<img[^>]+src="([^"]+)"/g)) allImgs.add(m[1]);

  // internal links (skip absolute URLs)
  for (const m of html.matchAll(/<a\s[^>]*href="([^"]+)"/gi)) {
    const href = m[1];
    if (/^(https?:)?\/\//.test(href)) continue;
    if (href.endsWith(".html")) allInternalLinks.add(href.split("#")[0]);
  }

  // anchor targets inside the same page (real links only, not <use>)
  for (const m of html.matchAll(/<a\s[^>]*href="#([^"]+)"/gi)) {
    const id = m[1];
    if (!html.includes(`id="${id}"`)) fail(`anchor #${id} has no target in this page`);
  }
}

/* --------------------------- js injected data ---------------------------- */
const mainJs = fs.readFileSync(path.join(ROOT, "js", "main.js"), "utf8");
for (const [key, value] of Object.entries(VERBATIM)) {
  if (key === "scope") {
    if (!mainJs.includes(SCOPE_RAW)) problems.push(`js/main.js: business scope not found`);
  } else if (!mainJs.includes(value)) {
    problems.push(`js/main.js: missing ${key} (${value})`);
  }
}
notes.push("js/main.js carries company name / address / emails / scope");

/* ------------------------- sprite reference check ------------------------- */
for (const id of allUseRefs) {
  if (!spriteIds.has(id)) problems.push(`SVG reference #${id} not found in images/sprite.svg`);
}
notes.push(`distinct <use> refs: ${allUseRefs.size} (all resolved: ${[...allUseRefs].every((i) => spriteIds.has(i))})`);

/* ------------------------------ asset check ------------------------------ */
for (const src of allImgs) {
  if (/^(https?:)?\/\//.test(src) || src.startsWith("data:")) continue;
  if (!fs.existsSync(path.join(ROOT, src))) problems.push(`missing image file: ${src}`);
}
notes.push(`images referenced: ${allImgs.size}`);

for (const link of allInternalLinks) {
  if (!fs.existsSync(path.join(ROOT, link))) problems.push(`missing internal link target: ${link}`);
}
notes.push(`internal page links: ${allInternalLinks.size}`);

/* --------------------------- legal page checks --------------------------- */
for (const page of ["privacy.html", "terms.html"]) {
  const file = path.join(ROOT, page);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, "utf8");
  const sections = [...html.matchAll(/<section class="legal-section" id="sec-(\d+)"/g)].map((m) => Number(m[1]));
  const expected = Array.from({ length: 18 }, (_, i) => i + 1);
  const missing = expected.filter((n) => !sections.includes(n));
  if (missing.length) problems.push(`${page}: missing legal sections ${missing.join(",")}`);
  const tables = (html.match(/<table class="legal-table"/g) || []).length;
  notes.push(`${page}: ${sections.length} legal sections, ${tables} tables`);
  if (tables < 3) problems.push(`${page}: expected at least 3 tables, found ${tables}`);
}

/* --------------------------------- output -------------------------------- */
console.log("=== VELORIA SITE AUDIT ===");
notes.forEach((n) => console.log("  info : " + n));
if (problems.length) {
  console.log("\n  FAIL :");
  problems.forEach((p) => console.log("  - " + p));
  console.log(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log("\n  OK   : all checks passed.");
