/**
 * Browser-level inspection via the Chrome DevTools Protocol.
 * Renders each page at a given viewport, measures layout overflow and runs
 * interaction checks (mobile nav, news filter, form validation, active nav).
 *
 * Usage: node tools/inspect.mjs [baseUrl] [width] [height]
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.argv[2] || "http://127.0.0.1:8123";
const WIDTH = Number(process.argv[3] || 1440);
const HEIGHT = Number(process.argv[4] || 900);
const PORT = 9333;
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const PAGES = ["index.html", "services.html", "culture.html", "news.html", "contact.html", "privacy.html", "terms.html"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ----------------------------- CDP client ----------------------------- */
class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        const list = this.events.get(msg.method) || [];
        list.forEach((fn) => fn(msg.params));
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error("timeout: " + method));
        }
      }, 30000);
    });
  }

  on(method, fn) {
    const list = this.events.get(method) || [];
    list.push(fn);
    this.events.set(method, list);
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text + " " + (res.exceptionDetails.exception?.description || ""));
    }
    return res.result.value;
  }
}

async function connect() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  return { cdp: new CDP(ws), targetId: target.id };
}

/* ------------------------------ expressions ------------------------------ */
const OVERFLOW_PROBE = `(async () => {
  // settle entrance animations first, so we measure the resting layout
  document.querySelectorAll('.reveal,.fade-up,.fade-in,.slide-left,.slide-right,.zoom-in')
    .forEach(el => el.classList.add('in'));
  await new Promise(r => setTimeout(r, 900));
  const vw = window.innerWidth;
  const offenders = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.right > vw + 1 || r.left < -1) {
      const tag = el.tagName.toLowerCase();
      const cls = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\\s+/).slice(0,3).join('.') : '';
      const parent = el.parentElement ? (el.parentElement.className && typeof el.parentElement.className === 'string' ? '.' + el.parentElement.className.trim().split(/\\s+/).slice(0,2).join('.') : '') : '';
      offenders.push({ sel: tag + cls, parent, left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) });
    }
  });
  return {
    innerWidth: vw,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    offenders: offenders.slice(0, 12),
    total: offenders.length
  };
})()`;

const STRUCTURE_PROBE = `(() => {
  const q = (s) => document.querySelectorAll(s).length;
  return {
    title: document.title,
    headerInjected: q('.site-header .nav__link'),
    footerInjected: q('.site-footer'),
    footerLegalLinks: q('.footer__legal-links a'),
    mascotsRendered: q('svg.mascot'),
    mascotsUnreplaced: q('[data-mascot]'),
    spriteSymbols: q('symbol'),
    jsonLd: q('script[type="application/ld+json"]'),
    revealTotal: q('.reveal, .fade-up, .fade-in, .slide-left, .slide-right, .zoom-in'),
    revealActive: q('.reveal.in, .fade-up.in, .fade-in.in, .slide-left.in, .slide-right.in, .zoom-in.in'),
    activeNav: (document.querySelector('.nav__link.is-active') || {}).textContent || null,
    backToTop: q('.back-to-top'),
    newsCards: q('.news-card'),
    newsHidden: q('.news-card.is-hidden'),
    paginationButtons: q('.pagination__btn'),
    description: (document.querySelector('meta[name="description"]') || {}).content,
    canonical: (document.querySelector('link[rel="canonical"]') || {}).href
  };
})()`;

const INTERACTION_PROBE = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const out = {};

  // news filter
  const filterBtns = document.querySelectorAll('[data-filter]');
  if (filterBtns.length) {
    const productBtn = Array.from(filterBtns).find(b => b.getAttribute('data-filter') === 'product');
    if (productBtn) {
      productBtn.click();
      await wait(120);
      const cards = Array.from(document.querySelectorAll('.news-card'));
      out.filter = {
        clicked: 'product',
        visible: cards.filter(c => !c.classList.contains('is-hidden')).length,
        allHaveProduct: cards.filter(c => !c.classList.contains('is-hidden'))
          .every(c => (c.getAttribute('data-category') || '').includes('product')),
        activeBtn: (document.querySelector('[data-filter].is-active') || {}).textContent
      };
      const all = document.querySelector('[data-filter="all"]');
      if (all) { all.click(); await wait(120); }
    }
  }

  // contact form validation
  const form = document.querySelector('[data-contact-form]');
  if (form) {
    form.querySelector('button[type="submit"]').click();
    await wait(120);
    out.form = {
      errorFields: form.querySelectorAll('.field.has-error').length,
      statusVisible: !!form.querySelector('[data-form-status].is-visible'),
      statusIsError: !!form.querySelector('[data-form-status].is-error')
    };
    const name = form.querySelector('[name="name"]');
    const email = form.querySelector('[name="email"]');
    const msg = form.querySelector('[name="message"]');
    const consent = form.querySelector('[name="consent"]');
    name.value = 'Test Buyer';
    email.value = 'buyer@example.com';
    msg.value = 'We need 2000 pieces of outerwear delivered to Rotterdam.';
    consent.checked = true;
    form.querySelector('button[type="submit"]').click();
    await wait(150);
    out.formSubmit = {
      errorFields: form.querySelectorAll('.field.has-error').length,
      statusVisible: !!form.querySelector('[data-form-status].is-visible'),
      statusIsError: !!form.querySelector('[data-form-status].is-error'),
      statusText: (form.querySelector('[data-form-status]') || {}).textContent
    };
  }

  // mobile nav toggle
  const siteHeader = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  if (toggle && siteHeader) {
    toggle.click();
    await wait(150);
    out.nav = {
      open: siteHeader.classList.contains('is-open'),
      ariaExpanded: toggle.getAttribute('aria-expanded'),
      bodyLocked: document.body.classList.contains('is-locked'),
      navVisible: getComputedStyle(document.querySelector('.nav')).visibility
    };
    toggle.click();
    await wait(120);
    out.navClosed = !siteHeader.classList.contains('is-open');
  }

  // header stuck state after scroll
  window.scrollTo(0, 900);
  await wait(250);
  out.stuck = siteHeader.classList.contains('is-stuck');
  out.backToTopVisible = document.querySelector('.back-to-top')
    ? document.querySelector('.back-to-top').classList.contains('is-visible') : false;
  window.scrollTo(0, 0);
  return out;
})()`;

/* --------------------------------- main --------------------------------- */
const userDataDir = path.join(os.tmpdir(), "chrome-veloria-cdp");
fs.mkdirSync(userDataDir, { recursive: true });

const chrome = spawn(CHROME, [
  "--headless=new",
  "--disable-gpu",
  "--no-sandbox",
  "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${userDataDir}`,
  "--no-first-run",
  "--no-default-browser-check",
  "about:blank",
], { stdio: "ignore" });

let failures = 0;

try {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) break;
    } catch {}
    await sleep(250);
  }

  for (const page of PAGES) {
    const { cdp } = await connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: WIDTH < 768,
    });

    const loaded = new Promise((resolve) => cdp.on("Page.loadEventFired", resolve));
    await cdp.send("Page.navigate", { url: `${BASE}/${page}` });
    await loaded;
    await sleep(900);

    const overflow = await cdp.eval(OVERFLOW_PROBE);
    const structure = await cdp.eval(STRUCTURE_PROBE);
    const interaction = await cdp.eval(INTERACTION_PROBE);

    const ok = overflow.scrollWidth <= WIDTH + 1 && structure.headerInjected === 5 && structure.footerInjected === 1 && structure.mascotsUnreplaced === 0;
    if (!ok) failures += 1;

    console.log(`\n=== ${page} @ ${WIDTH}px ===`);
    console.log(`  ${ok ? "OK  " : "FAIL"} layout: scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth} overflowNodes=${overflow.total}`);
    if (overflow.total) {
      overflow.offenders.forEach((o) => console.log(`        - ${o.sel}  left=${o.left} right=${o.right} w=${o.w}`));
    }
    console.log(`       nav=${structure.headerInjected} footer=${structure.footerInjected} mascots=${structure.mascotsRendered} unreplaced=${structure.mascotsUnreplaced} spriteSymbols=${structure.spriteSymbols} jsonLd=${structure.jsonLd}`);
    console.log(`       reveal=${structure.revealActive}/${structure.revealTotal} activeNav="${structure.activeNav}" backToTop=${structure.backToTop}`);
    console.log(`       canonical=${structure.canonical}`);
    if (structure.newsCards) console.log(`       news=${structure.newsCards} hidden=${structure.newsHidden} pagination=${structure.paginationButtons}`);
    if (interaction.filter) console.log(`       filter[product] -> visible=${interaction.filter.visible} correct=${interaction.filter.allHaveProduct} active="${interaction.filter.activeBtn}"`);
    if (interaction.form) console.log(`       form empty -> errorFields=${interaction.form.errorFields} statusError=${interaction.form.statusIsError}`);
    if (interaction.formSubmit) console.log(`       form filled -> errorFields=${interaction.formSubmit.errorFields} statusOk=${interaction.formSubmit.statusVisible && !interaction.formSubmit.statusIsError}`);
    if (interaction.nav) console.log(`       mobile nav -> open=${interaction.nav.open} aria=${interaction.nav.ariaExpanded} visible=${interaction.nav.navVisible} closed=${interaction.navClosed}`);
    console.log(`       stuckAfterScroll=${interaction.stuck} backToTopVisible=${interaction.backToTopVisible}`);
    cdp.ws.close();
  }
} finally {
  chrome.kill();
}

console.log(`\n${failures ? failures + " page(s) failed" : "all pages passed"}`);
process.exit(failures ? 1 : 0);

