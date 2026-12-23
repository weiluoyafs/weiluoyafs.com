/**
 * Placeholder image generator for the Veloria Apparel site.
 * Zero dependencies: writes PNG files with node:zlib only.
 *
 * Usage:  node tools/gen-images.mjs
 * Output: images/hero.png, images/app-1.png, images/app-2.png,
 *         images/app-phone.png, images/map.png, images/news-1..8.png
 */
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "images");

/* ------------------------------ PNG encoder ------------------------------ */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgb) {
  const stride = w * 3;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* -------------------------------- Canvas -------------------------------- */
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

class Canvas {
  constructor(w, h, bg = [255, 255, 255]) {
    this.w = w;
    this.h = h;
    this.data = Buffer.alloc(w * h * 3);
    for (let i = 0; i < w * h; i += 1) {
      this.data[i * 3] = bg[0];
      this.data[i * 3 + 1] = bg[1];
      this.data[i * 3 + 2] = bg[2];
    }
  }

  set(x, y, color, a = 1) {
    const px = x | 0;
    const py = y | 0;
    if (px < 0 || py < 0 || px >= this.w || py >= this.h || a <= 0) return;
    const i = (py * this.w + px) * 3;
    if (a >= 1) {
      this.data[i] = color[0];
      this.data[i + 1] = color[1];
      this.data[i + 2] = color[2];
      return;
    }
    this.data[i] = Math.round(this.data[i] * (1 - a) + color[0] * a);
    this.data[i + 1] = Math.round(this.data[i + 1] * (1 - a) + color[1] * a);
    this.data[i + 2] = Math.round(this.data[i + 2] * (1 - a) + color[2] * a);
  }

  fill(fn) {
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const c = fn(x, y);
        if (c) this.set(x, y, c[0], c[1] ?? 1);
      }
    }
  }

  rect(x, y, w, h, color, a = 1) {
    for (let yy = Math.max(0, y | 0); yy < Math.min(this.h, (y + h) | 0); yy += 1) {
      for (let xx = Math.max(0, x | 0); xx < Math.min(this.w, (x + w) | 0); xx += 1) {
        this.set(xx, yy, color, a);
      }
    }
  }

  roundRect(x, y, w, h, r, color, a = 1) {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x + w) | 0);
    const y1 = Math.min(this.h, (y + h) | 0);
    const rr = Math.min(r, w / 2, h / 2);
    for (let yy = y0; yy < y1; yy += 1) {
      for (let xx = x0; xx < x1; xx += 1) {
        const dx = Math.max(x0 + rr - xx, 0, xx - (x1 - 1 - rr));
        const dy = Math.max(y0 + rr - yy, 0, yy - (y1 - 1 - rr));
        if (dx * dx + dy * dy <= rr * rr + 0.5) this.set(xx, yy, color, a);
      }
    }
  }

  circle(cx, cy, r, color, a = 1) {
    const r2 = r * r;
    for (let yy = Math.max(0, (cy - r) | 0); yy < Math.min(this.h, (cy + r) | 0); yy += 1) {
      for (let xx = Math.max(0, (cx - r) | 0); xx < Math.min(this.w, (cx + r) | 0); xx += 1) {
        const dx = xx - cx;
        const dy = yy - cy;
        if (dx * dx + dy * dy <= r2) this.set(xx, yy, color, a);
      }
    }
  }

  ring(cx, cy, r, thickness, color, a = 1) {
    const outer = (r + thickness / 2) ** 2;
    const inner = (r - thickness / 2) ** 2;
    for (let yy = Math.max(0, (cy - r - thickness) | 0); yy < Math.min(this.h, (cy + r + thickness) | 0); yy += 1) {
      for (let xx = Math.max(0, (cx - r - thickness) | 0); xx < Math.min(this.w, (cx + r + thickness) | 0); xx += 1) {
        const d = (xx - cx) ** 2 + (yy - cy) ** 2;
        if (d <= outer && d >= inner) this.set(xx, yy, color, a);
      }
    }
  }

  poly(points, color, a = 1) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of points) {
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(this.h - 1, Math.ceil(maxY)); y += 1) {
      const xs = [];
      for (let i = 0; i < points.length; i += 1) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if (y1 === y2) continue;
        const t = (y - y1) / (y2 - y1);
        if (t >= 0 && t <= 1) xs.push(x1 + t * (x2 - x1));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.max(0, Math.round(xs[k])); x <= Math.min(this.w - 1, Math.round(xs[k + 1])); x += 1) {
          this.set(x, y, color, a);
        }
      }
    }
  }

  line(x1, y1, x2, y2, thickness, color, a = 1) {
    const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      this.circle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, thickness / 2, color, a);
    }
  }

  stripes(spacing, thickness, angle, color, a = 1) {
    const diag = Math.ceil(Math.hypot(this.w, this.h));
    for (let d = -diag; d < diag; d += spacing) {
      const rad = (angle * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      this.line(
        this.w / 2 - (dx * diag) / 2 - (dy * diag) / 2,
        this.h / 2 - (dy * diag) / 2 + (dx * diag) / 2,
        this.w / 2 + (dx * diag) / 2 - (dy * diag) / 2,
        this.h / 2 + (dy * diag) / 2 + (dx * diag) / 2,
        thickness,
        color,
        a
      );
    }
  }

  toPNG() {
    return encodePNG(this.w, this.h, this.data);
  }
}

/* ------------------------------- Palette -------------------------------- */
const INK = [11, 17, 25];
const INK_2 = [29, 39, 53];
const PAPER = [255, 255, 255];
const PAPER_2 = [244, 246, 249];
const PAPER_3 = [231, 236, 242];
const WARM = [247, 243, 238];
const ACCENT = [240, 78, 35];
const ACCENT_LIFT = [255, 106, 66];
const TEAL = [15, 181, 166];
const GOLD = [242, 179, 61];
const SLATE = [71, 84, 106];
const DIM = [124, 136, 153];

/* ------------------------------- Builders ------------------------------- */
function mix(c1, c2, t) {
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * t),
    Math.round(c1[1] + (c2[1] - c1[1]) * t),
    Math.round(c1[2] + (c2[2] - c1[2]) * t),
  ];
}

function radialGlow(canvas, cx, cy, radius, color, strength) {
  const r2 = radius * radius;
  for (let y = 0; y < canvas.h; y += 1) {
    for (let x = 0; x < canvas.w; x += 1) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      if (d2 > r2) continue;
      const f = 1 - Math.sqrt(d2) / radius;
      canvas.set(x, y, color, f * f * strength);
    }
  }
}

function buildHero(w = 1200, h = 930) {
  const c = new Canvas(w, h, INK);
  c.fill((x, y) => {
    const t = (x / w) * 0.55 + (y / h) * 0.45;
    return [mix(INK, INK_2, t)[0], mix(INK, INK_2, t)[1], mix(INK, INK_2, t)[2], 1];
  });
  radialGlow(c, w * 0.82, h * 0.16, w * 0.62, ACCENT, 0.55);
  radialGlow(c, w * 0.08, h * 0.92, w * 0.55, TEAL, 0.26);

  // angular brand slabs
  c.poly([[w * 0.52, -20], [w * 0.78, -20], [w * 0.42, h + 20], [w * 0.16, h + 20]], ACCENT, 0.16);
  c.poly([[w * 0.86, -20], [w * 0.95, -20], [w * 0.6, h + 20], [w * 0.5, h + 20]], TEAL, 0.13);

  // fabric-fold bands bottom-left
  for (let i = 0; i < 9; i += 1) {
    const bx = -40 + i * 46;
    const shade = mix(INK_2, PAPER, 0.05 + i * 0.02);
    c.poly([[bx, h], [bx + 34, h], [bx + 120, h * 0.52], [bx + 86, h * 0.52]], shade, 0.85);
  }

  // big outlined ring
  c.ring(w * 0.68, h * 0.42, w * 0.26, 3, PAPER, 0.16);
  c.ring(w * 0.68, h * 0.42, w * 0.17, 2, ACCENT_LIFT, 0.3);

  // diagonal micro stripes
  c.stripes(26, 2, -45, PAPER, 0.035);

  // accent ticks bottom
  for (let i = 0; i < 18; i += 1) {
    c.rect(w - 260 + i * 13, h - 74, 6, 28, mix(ACCENT, PAPER, i / 24), 0.75);
  }
  return c;
}

function buildAppOne(w = 960, h = 720) {
  const c = new Canvas(w, h, PAPER_2);
  // sidebar
  c.rect(0, 0, 190, h, INK);
  c.roundRect(28, 30, 134, 26, 6, PAPER, 0.9);
  for (let i = 0; i < 7; i += 1) {
    c.roundRect(28, 96 + i * 44, 134, 22, 6, i === 1 ? ACCENT : PAPER, i === 1 ? 0.95 : 0.18);
  }
  // top bar
  c.rect(190, 0, w - 190, 78, PAPER);
  c.roundRect(222, 22, 300, 34, 8, PAPER_3);
  c.roundRect(w - 160, 22, 130, 34, 8, ACCENT, 0.85);
  // KPI cards
  const kpi = [ACCENT, TEAL, GOLD, SLATE];
  for (let i = 0; i < 4; i += 1) {
    const x = 222 + i * 180;
    c.roundRect(x, 104, 160, 116, 12, PAPER);
    c.rect(x, 104, 160, 5, kpi[i], 0.95);
    c.roundRect(x + 18, 128, 92, 14, 6, mix(SLATE, PAPER, 0.55));
    c.roundRect(x + 18, 154, 120, 24, 6, mix(kpi[i], INK, 0.25));
  }
  // chart card
  c.roundRect(222, 244, 700, 200, 12, PAPER);
  c.roundRect(246, 266, 150, 14, 6, mix(SLATE, PAPER, 0.5));
  const bars = [0.42, 0.66, 0.5, 0.82, 0.6, 0.94, 0.74];
  bars.forEach((v, i) => {
    const bh = 120 * v;
    c.roundRect(252 + i * 92, 420 - bh, 54, bh, 6, i % 3 === 0 ? ACCENT : TEAL, 0.92);
  });
  c.line(240, 424, 900, 424, 2, PAPER_3);
  // right list
  c.roundRect(222, 470, 340, 210, 12, PAPER);
  c.roundRect(246, 492, 130, 14, 6, mix(SLATE, PAPER, 0.5));
  for (let i = 0; i < 5; i += 1) {
    c.circle(258, 532 + i * 30, 8, i === 2 ? ACCENT : TEAL, 0.9);
    c.roundRect(278, 525 + i * 30, 180 - i * 14, 12, 5, mix(SLATE, PAPER, 0.6));
  }
  c.roundRect(586, 470, 336, 210, 12, INK);
  c.roundRect(612, 492, 150, 14, 6, PAPER, 0.85);
  for (let i = 0; i < 4; i += 1) {
    c.roundRect(612, 530 + i * 38, 286 - i * 26, 12, 5, PAPER, 0.3);
  }
  c.roundRect(612, 640, 140, 26, 13, ACCENT, 0.95);
  return c;
}

function buildAppTwo(w = 960, h = 720) {
  const c = new Canvas(w, h, WARM);
  c.roundRect(40, 40, 880, 640, 18, PAPER);
  c.roundRect(40, 40, 880, 74, 18, INK);
  c.rect(40, 96, 880, 18, INK);
  c.roundRect(70, 62, 180, 16, 6, PAPER, 0.85);
  c.roundRect(w - 150, 60, 110, 24, 12, ACCENT, 0.95);

  // milestone graph
  const nodes = [
    [140, 240], [320, 200], [500, 260], [680, 210], [830, 300],
  ];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    c.line(nodes[i][0], nodes[i][1], nodes[i + 1][0], nodes[i + 1][1], 5, mix(PAPER_3, SLATE, 0.25), 0.95);
  }
  nodes.forEach((n, i) => {
    c.circle(n[0], n[1], 30, mix(PAPER, ACCENT, i / 8), 1);
    c.circle(n[0], n[1], 12, PAPER, 1);
  });
  c.roundRect(70, 340, 820, 78, 12, PAPER_2);
  c.roundRect(94, 362, 210, 16, 6, mix(SLATE, PAPER, 0.4));
  c.rect(94, 392, 600, 8, PAPER_3);
  c.rect(94, 392, 430, 8, TEAL, 0.95);

  // tracking rows
  for (let i = 0; i < 3; i += 1) {
    const y = 448 + i * 74;
    c.roundRect(70, y, 820, 60, 12, i % 2 === 0 ? PAPER_2 : PAPER_3, 0.7);
    c.roundRect(94, y + 20, 180, 14, 6, mix(SLATE, PAPER, 0.45));
    c.roundRect(320, y + 20, 220, 12, 5, mix(DIM, PAPER, 0.5));
    c.roundRect(700, y + 16, 160, 24, 12, i === 1 ? GOLD : TEAL, 0.9);
  }
  return c;
}

function buildPhone(w = 1000, h = 1200) {
  const c = new Canvas(w, h, PAPER);
  // soft backdrop
  radialGlow(c, w * 0.5, h * 0.45, w * 0.7, ACCENT, 0.1);
  c.roundRect(40, 40, w - 80, h - 80, 26, PAPER_2, 1);

  const pw = 420;
  const ph = 900;
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  // device body
  c.roundRect(px - 14, py - 14, pw + 28, ph + 28, 56, INK_2);
  c.roundRect(px, py, pw, ph, 46, INK);
  // screen
  c.roundRect(px + 16, py + 16, pw - 32, ph - 32, 36, mix(INK, INK_2, 0.5));
  // notch
  c.roundRect(px + pw / 2 - 62, py + 28, 124, 22, 11, [5, 8, 13]);

  const sx = px + 38;
  const sw = pw - 76;
  // header card
  c.roundRect(sx, py + 76, sw, 92, 16, ACCENT, 0.95);
  c.roundRect(sx + 22, py + 100, 150, 14, 6, PAPER, 0.85);
  c.roundRect(sx + 22, py + 126, 96, 20, 6, mix(ACCENT, PAPER, 0.55));
  // stat card
  c.roundRect(sx, py + 186, sw, 190, 16, [24, 33, 46]);
  ["Orders", "Shipped", "Stock cover"].forEach((label, i) => {
    const y = py + 212 + i * 52;
    c.roundRect(sx + 22, y, 110, 12, 5, PAPER, 0.45);
    c.roundRect(sx + sw - 110, y - 4, 88, 20, 10, i === 1 ? TEAL : ACCENT_LIFT, 0.9);
  });
  // chart card
  c.roundRect(sx, py + 394, sw, 210, 16, [24, 33, 46]);
  c.roundRect(sx + 22, py + 418, 120, 12, 5, PAPER, 0.4);
  const bh = [0.38, 0.62, 0.5, 0.86, 0.7, 0.95];
  bh.forEach((v, i) => {
    const barH = 110 * v;
    c.roundRect(sx + 24 + i * 54, py + 580 - barH, 34, barH, 8, i % 2 ? TEAL : ACCENT, 0.95);
  });
  // list card
  c.roundRect(sx, py + 622, sw, 180, 16, [24, 33, 46]);
  for (let i = 0; i < 4; i += 1) {
    const y = py + 652 + i * 38;
    c.circle(sx + 40, y + 8, 8, i === 0 ? ACCENT : TEAL, 0.95);
    c.roundRect(sx + 60, y, 150 - i * 16, 12, 5, PAPER, 0.35);
  }
  // home indicator
  c.roundRect(px + pw / 2 - 60, py + ph - 46, 120, 8, 4, PAPER, 0.45);
  return c;
}

function buildMap(w = 1200, h = 750) {
  const c = new Canvas(w, h, [233, 239, 242]);
  // water
  c.poly([[w * 0.74, -10], [w + 10, -10], [w + 10, h + 10], [w * 0.58, h + 10]], [201, 223, 235], 1);
  // blocks
  const block = [214, 222, 228];
  for (let i = 0; i < 9; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      const bx = 40 + i * 118;
      const by = 40 + j * 138;
      if (bx > w * 0.66) continue;
      c.roundRect(bx, by, 92, 104, 6, block, 1);
    }
  }
  // park
  c.roundRect(120, 470, 200, 200, 14, [206, 226, 205], 1);
  c.circle(180, 540, 26, [186, 212, 184], 1);
  c.circle(250, 580, 34, [186, 212, 184], 1);
  // roads
  for (let i = 0; i < 5; i += 1) c.rect(0, 120 + i * 138, w * 0.72, 12, [252, 252, 252], 1);
  for (let i = 0; i < 7; i += 1) c.rect(96 + i * 118, 0, 12, h, [252, 252, 252], 1);
  c.rect(0, 690, w * 0.72, 16, [252, 252, 252], 1);
  // main avenue
  c.rect(0, 330, w * 0.75, 22, [246, 224, 176], 1);

  // marker
  const mx = 560;
  const my = 420;
  c.ring(mx, my, 78, 5, ACCENT, 0.22);
  c.ring(mx, my, 52, 5, ACCENT, 0.4);
  c.circle(mx, my, 30, ACCENT);
  c.circle(mx, my, 12, PAPER);
  c.poly([[mx - 20, my + 20], [mx + 20, my + 20], [mx, my + 62]], ACCENT);
  // label chip
  c.roundRect(mx - 190, my - 118, 380, 52, 10, PAPER, 0.97);
  c.roundRect(mx - 170, my - 102, 180, 16, 6, mix(SLATE, PAPER, 0.35));
  c.roundRect(mx + 30, my - 102, 140, 16, 6, mix(ACCENT, PAPER, 0.35));
  return c;
}

function buildNews(index) {
  const w = 800;
  const h = 500;
  const palettes = [
    [ACCENT, INK],
    [TEAL, INK],
    [GOLD, INK_2],
    [ACCENT_LIFT, INK],
    [SLATE, INK],
    [TEAL, INK_2],
    [ACCENT, INK_2],
    [GOLD, INK],
  ];
  const [main, deep] = palettes[index % palettes.length];
  const c = new Canvas(w, h, deep);
  c.fill((x, y) => {
    const t = (x / w) * 0.6 + (y / h) * 0.4;
    const m = mix(deep, INK, t);
    return [m[0], m[1], m[2], 1];
  });
  radialGlow(c, w * (0.2 + 0.6 * ((index % 3) / 2)), h * 0.3, w * 0.55, main, 0.42);
  c.stripes(30, 2, -45, PAPER, 0.04);

  const motif = index % 4;
  if (motif === 0) {
    for (let i = 0; i < 6; i += 1) {
      c.roundRect(70 + i * 58, 300 - i * 26, 40, 150 + i * 26, 8, main, 0.75);
    }
  } else if (motif === 1) {
    for (let i = 0; i < 4; i += 1) {
      c.ring(w * 0.62, h * 0.46, 70 + i * 62, 4, main, 0.55 - i * 0.08);
    }
    c.circle(w * 0.62, h * 0.46, 34, main, 0.9);
  } else if (motif === 2) {
    c.poly([[w * 0.42, 120], [w * 0.86, h - 60], [w * 0.5, h - 60]], main, 0.85);
    c.poly([[w * 0.2, h - 80], [w * 0.56, 90], [w * 0.36, h - 80]], PAPER, 0.14);
  } else {
    for (let i = 0; i < 18; i += 1) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      c.circle(120 + col * 90, 150 + row * 90, 26, i % 4 === 0 ? main : PAPER, i % 4 === 0 ? 0.95 : 0.16);
    }
  }

  // bottom band + caption lines
  c.rect(0, h - 86, w, 86, [0, 0, 0], 0.45);
  c.roundRect(40, h - 62, 220, 14, 5, PAPER, 0.9);
  c.roundRect(40, h - 38, 340, 10, 4, PAPER, 0.4);
  c.roundRect(w - 130, h - 60, 60, 26, 13, main, 0.95);
  return c;
}

/* -------------------------------- Write -------------------------------- */
const files = [
  ["hero.png", buildHero()],
  ["app-1.png", buildAppOne()],
  ["app-2.png", buildAppTwo()],
  ["app-phone.png", buildPhone()],
  ["map.png", buildMap()],
];
for (let i = 1; i <= 8; i += 1) files.push([`news-${i}.png`, buildNews(i - 1)]);

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, canvas] of files) {
  const buf = canvas.toPNG();
  fs.writeFileSync(path.join(OUT_DIR, name), buf);
  console.log(`wrote images/${name}  ${canvas.w}x${canvas.h}  ${(buf.length / 1024).toFixed(1)} KB`);
}
console.log("done");
