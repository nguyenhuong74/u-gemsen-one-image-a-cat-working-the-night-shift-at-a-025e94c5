// A Cat Working the Night Shift at a Convenience Store — make.fun entry.
//
// Three candidate compositions considered:
//  1. Tiny cat lost in a huge empty store aisle (funny scale, but the cat
//     and the till would read too small at a glance).
//  2. Close-up of a paw scanning one tuna can (clear gag, but loses the
//     store, the uniform, and most of the character's charm).
//  3. CHOSEN: a big, sleepy orange cat centred behind the checkout
//     counter, wearing a tiny cap and name tag, one paw parked on the
//     scanner, register reading 3:00 AM, snack shelves and a moonlit
//     window behind, and a "NO REFUNDS / ONLY NAPS" counter sign.
//     Everything the brief asks for is legible in one glance.
//
// Self-review: the cat is deliberately oversized and centred so character
// charm carries the picture; the comedy is stacked in small concrete
// details (name tag "MISO", paw on the scanner beaming a tuna can, the
// 3:00 AM register, floating Zzz, bow tie) without cluttering the
// silhouette. Bold flat shapes, dark night background, warm cat against
// teal store colours for contrast.
//
// The picture is generated entirely in code: shapes are rasterised into
// an RGBA buffer at 2x and downsampled for smooth edges, text uses a
// hand-drawn 5x7 bitmap font, and the PNG is encoded with node:zlib
// plus a hand-implemented CRC32. No external assets or dependencies.
// Deterministic: same bytes on every run.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const SS = 2; // supersample factor
const RW = W * SS;
const RH = H * SS;
const buf = new Uint8ClampedArray(RW * RH * 4);

type RGBA = [number, number, number, number];
const C = (hex: string, a = 255): RGBA => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
  a,
];

// Palette
const NAVY = C("#16264d");
const NAVY2 = C("#0d1836");
const TEAL = C("#0e7c86");
const TEAL_D = C("#0a5560");
const TEAL_L = C("#37b8b2");
const CREAM = C("#fff3d6");
const PAPER = C("#fffaf0");
const ORANGE = C("#f59a3c");
const ORANGE_D = C("#d97706");
const ORANGE_L = C("#ffc46b");
const PINK = C("#ff9fb2");
const INK = C("#23202b");
const RED = C("#e63946");
const YELLOW = C("#ffd23f");
const GREEN = C("#7bc950");
const PURPLE = C("#8e6cc8");
const BLUE = C("#4ea8de");
const BROWN = C("#8a5a33");

function blend(x: number, y: number, col: RGBA): void {
  if (x < 0 || y < 0 || x >= RW || y >= RH) return;
  const i = (y * RW + x) * 4;
  const a = col[3] / 255;
  buf[i] = col[0] * a + buf[i] * (1 - a);
  buf[i + 1] = col[1] * a + buf[i + 1] * (1 - a);
  buf[i + 2] = col[2] * a + buf[i + 2] * (1 - a);
  buf[i + 3] = 255;
}

// All drawing coordinates are in final-image (1024) space.
function rect(x: number, y: number, w: number, h: number, col: RGBA): void {
  const x0 = Math.round(x * SS), y0 = Math.round(y * SS);
  const x1 = Math.round((x + w) * SS), y1 = Math.round((y + h) * SS);
  for (let yy = y0; yy < y1; yy++)
    for (let xx = x0; xx < x1; xx++) blend(xx, yy, col);
}

function rrect(x: number, y: number, w: number, h: number, r: number, col: RGBA): void {
  const x0 = Math.floor(x * SS), y0 = Math.floor(y * SS);
  const x1 = Math.ceil((x + w) * SS), y1 = Math.ceil((y + h) * SS);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const px = xx / SS, py = yy / SS;
      const cx = Math.max(x + r, Math.min(px, x + w - r));
      const cy = Math.max(y + r, Math.min(py, y + h - r));
      if ((px - cx) ** 2 + (py - cy) ** 2 <= r * r) blend(xx, yy, col);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, col: RGBA): void {
  const x0 = Math.floor((cx - rx) * SS), x1 = Math.ceil((cx + rx) * SS);
  const y0 = Math.floor((cy - ry) * SS), y1 = Math.ceil((cy + ry) * SS);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const dx = (xx / SS - cx) / rx, dy = (yy / SS - cy) / ry;
      if (dx * dx + dy * dy <= 1) blend(xx, yy, col);
    }
  }
}

function polygon(pts: [number, number][], col: RGBA): void {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) * SS), x1 = Math.ceil(Math.max(...xs) * SS);
  const y0 = Math.floor(Math.min(...ys) * SS), y1 = Math.ceil(Math.max(...ys) * SS);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const px = xx / SS, py = yy / SS;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      if (inside) blend(xx, yy, col);
    }
  }
}

function line(x1: number, y1: number, x2: number, y2: number, wdt: number, col: RGBA): void {
  const r = wdt / 2;
  const x0 = Math.floor((Math.min(x1, x2) - r) * SS);
  const x1b = Math.ceil((Math.max(x1, x2) + r) * SS);
  const y0 = Math.floor((Math.min(y1, y2) - r) * SS);
  const y1b = Math.ceil((Math.max(y1, y2) + r) * SS);
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  for (let yy = y0; yy < y1b; yy++) {
    for (let xx = x0; xx < x1b; xx++) {
      const px = xx / SS, py = yy / SS;
      let t = ((px - x1) * dx + (py - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = x1 + t * dx - px, ey = y1 + t * dy - py;
      if (ex * ex + ey * ey <= r * r) blend(xx, yy, col);
    }
  }
}

// Quadratic curve as a chain of thick segments.
function curve(
  x1: number, y1: number, cx: number, cy: number,
  x2: number, y2: number, wdt: number, col: RGBA,
): void {
  let px = x1, py = y1;
  for (let i = 1; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    const x = u * u * x1 + 2 * u * t * cx + t * t * x2;
    const y = u * u * y1 + 2 * u * t * cy + t * t * y2;
    line(px, py, x, y, wdt, col);
    px = x; py = y;
  }
}

// ---- 5x7 bitmap font (hand-drawn) ----
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  ":": [".....", "..#..", "..#..", ".....", "..#..", "..#..", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function text(s: string, cx: number, y: number, scale: number, col: RGBA): void {
  let x = cx - textWidth(s, scale) / 2;
  for (const ch of s.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let row = 0; row < 7; row++)
      for (let colI = 0; colI < 5; colI++)
        if (glyph[row][colI] === "#")
          rect(x + colI * scale, y + row * scale, scale, scale, col);
    x += 6 * scale;
  }
}

// ============================ SCENE ============================

// Night wall gradient
for (let yy = 0; yy < RH; yy++) {
  const t = yy / RH;
  const col: RGBA = [
    NAVY[0] + (NAVY2[0] - NAVY[0]) * t,
    NAVY[1] + (NAVY2[1] - NAVY[1]) * t,
    NAVY[2] + (NAVY2[2] - NAVY[2]) * t,
    255,
  ];
  for (let xx = 0; xx < RW; xx++) blend(xx, yy, col);
}

// Fluorescent light strips + soft glow
ellipse(512, 70, 470, 90, C("#bfefff", 36));
rrect(120, 22, 340, 16, 8, C("#e8fbff"));
rrect(564, 22, 340, 16, 8, C("#e8fbff"));

// Moon window, top left
rrect(44, 56, 196, 168, 18, TEAL_D);
rrect(58, 70, 168, 140, 12, C("#0a1230"));
ellipse(176, 112, 34, 34, YELLOW);
ellipse(192, 102, 30, 30, C("#0a1230")); // crescent bite
for (const [sx, sy, sr] of [
  [88, 92, 4], [120, 140, 3], [84, 176, 3], [150, 186, 4], [206, 168, 3],
] as const) ellipse(sx, sy, sr, sr, PAPER);
line(142, 70, 142, 210, 8, TEAL_D);
line(58, 140, 226, 140, 8, TEAL_D);

// Hanging shop sign, top centre
line(392, 38, 392, 66, 6, INK);
line(632, 38, 632, 66, 6, INK);
rrect(292, 62, 440, 104, 22, YELLOW);
rrect(304, 74, 416, 80, 16, C("#fff7dd"));
text("MEOW MART", 512, 88, 7, INK);

// OPEN 24H neon, top right
rrect(788, 62, 196, 84, 18, C("#2a1140"));
rrect(788, 62, 196, 84, 18, C("#ff5d8f", 0)); // placeholder keeps shape order simple
text("OPEN", 886, 74, 5, C("#ff8fab"));
text("24H", 886, 112, 4, C("#7bf1ff"));

// ---- Snack shelves (left and right, behind the cat) ----
const packetCols = [RED, YELLOW, GREEN, PURPLE, BLUE, C("#ff8c42"), PINK, TEAL_L];
function shelf(x: number, seed: number): void {
  rrect(x, 252, 252, 430, 14, C("#123a4d"));
  for (let row = 0; row < 3; row++) {
    const sy = 272 + row * 138;
    for (let i = 0; i < 4; i++) {
      const px = x + 16 + i * 58;
      const col = packetCols[(seed + row * 4 + i) % packetCols.length];
      rrect(px, sy, 48, 92, 7, col);
      rect(px, sy, 48, 12, C("#000000", 70)); // crimped top
      ellipse(px + 24, sy + 46, 15, 15, PAPER); // label disc
      ellipse(px + 24, sy + 46, 8, 8, col);
      rect(px + 8, sy + 72, 32, 6, C("#ffffff", 160));
    }
    rect(x + 6, sy + 98, 240, 12, TEAL_D); // shelf board
  }
}
shelf(28, 0);
shelf(744, 3);

// ============================ THE CAT ============================

// (No tail: behind a counter it read as a raised arm and muddled the pose.)

// Body in a teal uniform vest
ellipse(512, 690, 196, 170, TEAL);
polygon([[440, 560], [584, 560], [512, 700]], CREAM); // shirt V
line(440, 560, 512, 700, 10, TEAL_D);
line(584, 560, 512, 700, 10, TEAL_D);
// Bow tie
polygon([[512, 612], [462, 588], [462, 636]], RED);
polygon([[512, 612], [562, 588], [562, 636]], RED);
ellipse(512, 612, 15, 15, C("#b71f2e"));

// Ears
polygon([[330, 300], [352, 128], [478, 218]], ORANGE);
polygon([[694, 300], [672, 128], [546, 218]], ORANGE);
polygon([[356, 272], [368, 172], [442, 226]], PINK);
polygon([[668, 272], [656, 172], [582, 226]], PINK);

// Head
ellipse(512, 398, 232, 204, ORANGE);
// Forehead stripes
for (const [sx, sy, ex, ey] of [
  [452, 212, 458, 262], [512, 200, 512, 254], [572, 212, 566, 262],
] as const) line(sx, sy, ex, ey, 15, ORANGE_D);
// Cheek stripes
line(292, 420, 348, 434, 13, ORANGE_D);
line(298, 466, 352, 470, 13, ORANGE_D);
line(732, 420, 676, 434, 13, ORANGE_D);
line(726, 466, 672, 470, 13, ORANGE_D);

// Tiny uniform cap, tilted between the ears
ellipse(512, 216, 118, 62, TEAL);
rect(394, 200, 236, 34, TEAL);
rrect(404, 228, 216, 26, 13, TEAL_D); // brim
ellipse(512, 190, 22, 18, PAPER); // paw badge
for (const [px, py] of [[488, 168], [512, 160], [536, 168]] as const)
  ellipse(px, py, 8, 10, PAPER);

// Cream muzzle
ellipse(512, 492, 118, 76, CREAM);
ellipse(448, 512, 52, 40, CREAM);
ellipse(576, 512, 52, 40, CREAM);

// Sleepy half-closed eyes: heavy lids, happy-tired arcs
ellipse(414, 402, 42, 34, PAPER);
ellipse(610, 402, 42, 34, PAPER);
ellipse(414, 412, 17, 15, INK);
ellipse(610, 412, 17, 15, INK);
ellipse(420, 406, 6, 6, PAPER);
ellipse(616, 406, 6, 6, PAPER);
// Eyelids drooping over the top half
polygon([[368, 402], [460, 402], [452, 366], [376, 366]], ORANGE);
polygon([[564, 402], [656, 402], [648, 366], [572, 366]], ORANGE);
curve(372, 404, 414, 424, 456, 404, 9, INK); // lid line
curve(568, 404, 610, 424, 652, 404, 9, INK);
// Raised sleepy brows
curve(378, 348, 414, 332, 452, 346, 9, ORANGE_D);
curve(572, 346, 610, 332, 646, 348, 9, ORANGE_D);

// Nose + small yawn mouth
polygon([[488, 468], [536, 468], [512, 492]], C("#ff6b8a"));
ellipse(512, 528, 26, 30, C("#7c2d3e")); // yawn
ellipse(512, 542, 17, 14, PINK); // tongue
curve(478, 500, 494, 512, 510, 504, 7, INK);
curve(546, 500, 530, 512, 514, 504, 7, INK);

// Blush
ellipse(352, 478, 34, 18, C("#ff9fb2", 150));
ellipse(672, 478, 34, 18, C("#ff9fb2", 150));

// Whiskers
for (const [x1, y1, x2, y2] of [
  [392, 486, 268, 462], [392, 508, 272, 510], [396, 530, 292, 556],
  [632, 486, 756, 462], [632, 508, 752, 510], [628, 530, 732, 556],
] as const) line(x1, y1, x2, y2, 6, C("#ffffff", 200));

// Floating Zzz
text("Z", 716, 252, 5, C("#aee6ff"));
text("Z", 756, 214, 7, C("#aee6ff"));
text("Z", 806, 162, 9, C("#aee6ff"));

// Name tag on the vest
rrect(606, 594, 100, 46, 10, PAPER);
rrect(606, 594, 100, 13, 7, RED);
text("MISO", 656, 612, 3.5, INK);

// ============================ COUNTER ============================

// Counter top (perspective slab) and front
polygon([[52, 726], [972, 726], [1024, 792], [0, 792]], C("#ffe9bd"));
rect(0, 792, 1024, 232, TEAL);
rect(0, 792, 1024, 14, TEAL_D);
for (let i = 0; i < 8; i++) rect(64 + i * 128, 820, 6, 180, C("#000000", 40));

// Counter sign gag
rrect(252, 838, 520, 150, 20, CREAM);
text("NO REFUNDS", 512, 858, 8, RED);
text("ONLY NAPS", 512, 932, 5, TEAL_D);

// ---- Scanner (left) with the cat's paw parked on it ----
rrect(120, 636, 216, 96, 18, INK);
rrect(140, 652, 176, 52, 12, C("#3d0a12"));
rrect(140, 652, 176, 52, 12, C("#ff2233", 90)); // red glass glow
line(150, 678, 306, 678, 7, RED); // scan line

// Tuna can being scanned, with barcode
rrect(392, 646, 104, 84, 10, BLUE);
ellipse(444, 646, 52, 14, C("#cfd8dc"));
ellipse(444, 646, 36, 9, C("#90a4ae"));
rrect(410, 672, 68, 44, 6, PAPER);
for (let i = 0; i < 7; i++)
  rect(418 + i * 9, 680, i % 2 ? 3 : 5, 28, INK); // barcode
// Red beam from scanner to can
polygon([[316, 664], [396, 676], [396, 706], [316, 696]], C("#ff2233", 110));
line(316, 680, 396, 690, 5, RED);

// Cat's left arm reaching to the scanner, paw on top of it
curve(372, 640, 300, 612, 238, 630, 62, ORANGE);
ellipse(228, 632, 56, 40, ORANGE);
for (const dx of [-30, 0, 30]) line(228 + dx, 606, 228 + dx, 630, 7, ORANGE_D); // toes
ellipse(228, 648, 26, 16, PINK); // paw pad peeking

// ---- Register (right) reading 3:00 AM ----
rrect(712, 596, 232, 136, 18, C("#37474f"));
rrect(732, 616, 192, 70, 10, C("#0b2e1f"));
text("3:00 AM", 828, 632, 5, C("#69f0ae"));
for (let r = 0; r < 2; r++)
  for (let i = 0; i < 5; i++)
    rrect(736 + i * 40, 696 + r * 0, 30, 18, 5, i === 4 ? RED : C("#eceff1"));
// Receipt curling out of the top
polygon([[864, 600], [904, 600], [910, 512], [888, 496], [858, 528]], PAPER);
for (let i = 0; i < 4; i++) rect(870, 528 + i * 16, 30, 6, C("#b0bec5"));

// Right arm resting its paw on the counter beside the register
curve(646, 672, 662, 696, 656, 716, 52, ORANGE);
ellipse(656, 722, 54, 30, ORANGE);
for (const dx of [-28, 0, 28]) line(656 + dx, 704, 656 + dx, 722, 7, ORANGE_D);

// Milk carton + snack packet waiting on the counter
polygon([[38, 664], [92, 664], [92, 748], [38, 748]], PAPER);
polygon([[38, 664], [65, 634], [92, 664]], BLUE);
rect(38, 692, 54, 30, BLUE);
ellipse(65, 707, 12, 10, PAPER);
rrect(884, 656, 74, 92, 8, PURPLE);
rect(884, 656, 74, 12, C("#000000", 70));
ellipse(921, 698, 18, 18, PAPER);
ellipse(921, 698, 10, 10, PURPLE);

// ============================ PNG ENCODE ============================

// Downsample 2x -> 1x
const out = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4;
    for (let ch = 0; ch < 4; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += buf[((y * SS + dy) * RW + x * SS + dx) * 4 + ch];
      out[o + ch] = Math.round(sum / (SS * SS));
    }
  }
}

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++)
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, data.length);
  const body = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) body[i] = type.charCodeAt(i);
  body.set(data, 4);
  const crc = new Uint8Array(4);
  new DataView(crc.buffer).setUint32(0, crc32(body));
  const all = new Uint8Array(4 + body.length + 4);
  all.set(len, 0);
  all.set(body, 4);
  all.set(crc, 4 + body.length);
  return all;
}

const ihdr = new Uint8Array(13);
const dv = new DataView(ihdr.buffer);
dv.setUint32(0, W);
dv.setUint32(4, H);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA

const raw = new Uint8Array(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter: none
  raw.set(out.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, png);
console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
