// Eight Arms, One Ramen Pot — a program that paints one square picture.
// A focused octopus chef in a headband runs a busy ramen kitchen, every
// arm doing a different job at once. No dependencies, no network, and
// deterministic: each run writes the same PNG byte for byte.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 800;
const H = 800;
type RGB = [number, number, number];
const px = new Uint8Array(W * H * 3);

function put(x: number, y: number, c: RGB, a = 1) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = px[i] * (1 - a) + c[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + c[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + c[2] * a;
}
function rect(x: number, y: number, w: number, h: number, c: RGB, a = 1) {
  for (let j = Math.floor(y); j < y + h; j++)
    for (let i = Math.floor(x); i < x + w; i++) put(i, j, c, a);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) put(x, y, c, a);
    }
}
function ring(cx: number, cy: number, rx: number, ry: number, t: number, c: RGB, a = 1) {
  for (let y = Math.floor(cy - ry - t); y <= cy + ry + t; y++)
    for (let x = Math.floor(cx - rx - t); x <= cx + rx + t; x++) {
      const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
      if (Math.abs(d - 1) * Math.min(rx, ry) <= t) put(x, y, c, a);
    }
}
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: RGB, a = 1) {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
  for (let s = 0; s <= steps; s++) {
    const x = x1 + (x2 - x1) * (s / steps);
    const y = y1 + (y2 - y1) * (s / steps);
    ellipse(x, y, t / 2, t / 2, c, a);
  }
}
function curve(pts: [number, number][], t: number, c: RGB, a = 1) {
  // Catmull-Rom through the control points, drawn as short thick segments.
  const p = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < p.length - 2; i++) {
    for (let s = 0; s < 24; s++) {
      const u = s / 24, u2 = u * u, u3 = u2 * u;
      const f = (k: number) =>
        0.5 * (2 * p[i][k] + (-p[i - 1][k] + p[i + 1][k]) * u +
          (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * u2 +
          (-p[i - 1][k] + 3 * p[i][k] - 3 * p[i + 1][k] + p[i + 2][k]) * u3);
      ellipse(f(0), f(1), t / 2, t / 2, c, a);
    }
  }
}
function poly(pts: [number, number][], c: RGB, a = 1) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) put(x, y, c, a);
    }
}
const FONT: Record<string, string[]> = {
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
function text(s: string, cx: number, y: number, scale: number, c: RGB) {
  const w = s.length * 6 * scale - scale;
  let x = cx - w / 2;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") rect(x + col * scale, y + r * scale, scale, scale, c);
    x += 6 * scale;
  }
}

// Palette — warm kitchen light against a deep teal night wall.
const wall: RGB = [38, 74, 78], wallLow: RGB = [29, 58, 62];
const wood: RGB = [122, 74, 42], woodDark: RGB = [84, 48, 28], woodLight: RGB = [160, 102, 58];
const cream: RGB = [250, 238, 214], paper: RGB = [246, 226, 188];
const red: RGB = [196, 52, 44], redDark: RGB = [150, 36, 34];
const octo: RGB = [238, 110, 92], octoDark: RGB = [205, 78, 66], octoPale: RGB = [252, 176, 152];
const broth: RGB = [240, 178, 84], noodle: RGB = [250, 214, 130];
const green: RGB = [86, 160, 84], steel: RGB = [168, 178, 186], steelDark: RGB = [104, 116, 126];
const ink: RGB = [34, 28, 30], glow: RGB = [255, 196, 110];

// Background wall with a soft warm gradient and hanging glow.
for (let y = 0; y < H; y++) {
  const t = y / H;
  rect(0, y, W, 1, [wall[0] + (wallLow[0] - wall[0]) * t, wall[1] + (wallLow[1] - wall[1]) * t, wall[2] + (wallLow[2] - wall[2]) * t]);
}
ellipse(400, 330, 380, 300, glow, 0.16);
ellipse(400, 330, 250, 200, glow, 0.14);

// Wooden sign across the top.
rect(190, 26, 420, 74, woodDark);
rect(200, 36, 400, 54, wood);
text("RAMEN 8!", 400, 46, 5, cream);
line(230, 26, 215, 0, 5, ink); line(570, 26, 585, 0, 5, ink);

// Paper lanterns left and right, glowing.
for (const lx of [92, 708]) {
  line(lx, 0, lx, 66, 4, ink);
  ellipse(lx, 112, 46, 50, glow, 0.35);
  ellipse(lx, 112, 34, 42, [250, 166, 84]);
  for (const dy of [-26, -9, 9, 26]) ring(lx, 112 + dy, 33 - Math.abs(dy) * 0.35, 7, 2, redDark, 0.55);
  rect(lx - 12, 66, 24, 8, redDark); rect(lx - 12, 150, 24, 8, redDark);
  line(lx, 158, lx, 186, 4, red);
}

// Back shelves with stacked bowls, jars and bottles.
for (const sy of [216, 300]) {
  rect(36, sy, 190, 12, woodDark); rect(574, sy, 190, 12, woodDark);
}
function shelfBowl(x: number, y: number, c: RGB) {
  poly([[x - 26, y], [x + 26, y], [x + 16, y + 18], [x - 16, y + 18]], c);
  ellipse(x, y, 26, 6, cream);
}
shelfBowl(80, 196, red); shelfBowl(140, 196, [52, 110, 150]); shelfBowl(196, 196, green);
shelfBowl(618, 196, green); shelfBowl(676, 196, red); shelfBowl(728, 196, [52, 110, 150]);
for (const [jx, jc] of [[70, broth], [118, red], [166, green], [640, green], [690, broth], [736, red]] as [number, RGB][]) {
  rect(jx - 15, 258, 30, 42, jc); rect(jx - 15, 258, 30, 9, woodDark);
  ellipse(jx - 6, 278, 5, 12, cream, 0.35);
}
// Menu cards pinned to the wall.
for (const mx of [58, 690]) {
  rect(mx, 348, 56, 76, paper);
  rect(mx, 348, 56, 14, red);
  for (let r = 0; r < 4; r++) rect(mx + 9, 374 + r * 13, 38 - (r % 2) * 12, 5, ink);
}

// The eight arms first, so the body overlaps their roots. Each arm ends
// at a different job: bowl, chopsticks, ladle, serving bowl, kettle,
// egg, bell and another serving bowl.
const arm = (pts: [number, number][]) => {
  curve(pts, 34, octoDark);
  curve(pts, 27, octo);
};
arm([[330, 360], [238, 300], [168, 268], [128, 300]]);          // holds a bowl up
arm([[318, 410], [240, 420], [196, 470], [232, 516]]);          // chopsticks into the pot
arm([[330, 470], [262, 520], [252, 576], [292, 606]]);          // ladle at the pot rim
arm([[350, 520], [270, 590], [196, 624], [140, 612]]);          // serves a bowl left
arm([[470, 360], [562, 300], [632, 268], [672, 300]]);          // kettle pouring
arm([[482, 410], [560, 420], [604, 470], [568, 516]]);          // cracks an egg
arm([[470, 470], [538, 520], [548, 576], [508, 606]]);          // rings the bell
arm([[450, 520], [530, 590], [604, 624], [660, 612]]);          // serves a bowl right
// Suckers along the two serving arms.
for (const [sx, sy] of [[250, 596], [208, 618], [550, 596], [592, 618]] as [number, number][])
  ellipse(sx, sy, 7, 7, octoPale);

// Body and head — one big focused dome.
ellipse(400, 430, 128, 118, octoDark);
ellipse(400, 414, 122, 116, octo);
ellipse(352, 356, 44, 30, octoPale, 0.5);
// Chef headband with a red disc and fluttering tails.
rect(284, 322, 232, 44, cream);
rect(284, 322, 232, 10, [226, 210, 182]);
ellipse(400, 344, 17, 17, red);
poly([[512, 330], [566, 306], [556, 348], [514, 356]], cream);
poly([[512, 352], [560, 356], [540, 388], [512, 370]], [238, 224, 198]);
// Focused face: angled brows, eyes locked on the pot, small firm mouth.
line(330, 396, 372, 410, 9, ink); line(470, 396, 428, 410, 9, ink);
ellipse(354, 428, 13, 16, ink); ellipse(446, 428, 13, 16, ink);
ellipse(358, 422, 4, 5, cream); ellipse(450, 422, 4, 5, cream);
curve([[378, 478], [400, 488], [422, 478]], 7, ink);
ellipse(318, 462, 20, 12, red, 0.35); ellipse(482, 462, 20, 12, red, 0.35);
// Apron front.
poly([[338, 500], [462, 500], [486, 620], [314, 620]], cream);
rect(338, 500, 124, 14, red);
ellipse(400, 556, 26, 26, red, 0.9);
ellipse(400, 556, 15, 15, cream);

// Props at the arm tips.
// Held bowl (top left) with noodles and an egg.
poly([[86, 292], [170, 292], [148, 332], [108, 332]], [52, 110, 150]);
ellipse(128, 292, 42, 10, noodle);
ellipse(112, 288, 13, 9, cream); ellipse(112, 288, 6, 5, broth);
// Kettle (top right) pouring a stream of broth.
ellipse(672, 282, 38, 32, steelDark);
ellipse(672, 276, 34, 28, steel);
poly([[640, 268], [606, 292], [642, 300]], steelDark);
curve([[612, 296], [600, 340], [604, 392]], 7, broth, 0.9);
rect(656, 240, 32, 12, steelDark);
// Egg being cracked (right) with yolk dropping.
poly([[540, 500], [574, 486], [580, 516], [548, 524]], cream);
poly([[596, 486], [628, 500], [620, 524], [590, 516]], cream);
ellipse(584, 540, 13, 16, broth);
// Chopsticks lifting noodles (left of pot).
line(232, 516, 300, 452, 7, woodDark);
line(246, 528, 316, 462, 7, woodDark);
for (let i = 0; i < 5; i++)
  curve([[302 + i * 5, 458 + i * 3], [296 + i * 6, 506], [306 + i * 5, 548]], 5, noodle);
// Ladle (left rim) and service bell (right rim).
line(292, 606, 330, 548, 8, woodDark);
ellipse(334, 542, 20, 13, steel);
ellipse(508, 606, 30, 10, steelDark);
poly([[482, 606], [534, 606], [520, 578], [496, 578]], [250, 196, 92]);
ellipse(508, 574, 7, 7, red);

// Counter across the bottom.
rect(0, 628, W, 172, wood);
rect(0, 628, W, 22, woodLight);
for (let x = 40; x < W; x += 92) rect(x, 660, 8, 140, woodDark, 0.55);
rect(0, 788, W, 12, woodDark);

// The one big pot, centre stage, broth bubbling.
poly([[282, 560], [518, 560], [492, 700], [308, 700]], steelDark);
poly([[296, 574], [504, 574], [486, 688], [314, 688]], steel);
ellipse(400, 560, 118, 26, steelDark);
ellipse(400, 558, 106, 21, broth);
for (const [bx, by, br] of [[348, 554, 12], [402, 562, 15], [452, 552, 10], [376, 548, 8]] as [number, number, number][])
  ellipse(bx, by, br, br * 0.45, noodle);
ellipse(400, 630, 34, 34, red);
text("8", 400, 614, 5, cream);
rect(262, 576, 26, 12, steelDark); rect(512, 576, 26, 12, steelDark);
// Steam curls rising past the chef's face.
for (const [sx, ph] of [[330, 0], [400, 18], [470, 8]] as [number, number][])
  curve([[sx, 536], [sx - 20, 500], [sx + 18, 472], [sx - 6, 448 - ph]], 10, cream, 0.45);

// Served bowls steaming on the counter, left and right.
function servedBowl(x: number, c: RGB) {
  poly([[x - 62, 636], [x + 62, 636], [x + 40, 688], [x - 40, 688]], c);
  ellipse(x, 636, 62, 13, noodle);
  ellipse(x - 24, 632, 15, 10, cream); ellipse(x - 24, 632, 7, 6, broth);
  ellipse(x + 22, 634, 14, 9, cream); ring(x + 22, 634, 8, 5, 3, red);
  for (let i = 0; i < 6; i++) ellipse(x - 8 + i * 7, 628 + (i % 2) * 5, 4, 3, green);
  curve([[x - 18, 612], [x - 30, 578], [x - 12, 548]], 8, cream, 0.55);
  curve([[x + 20, 612], [x + 32, 578], [x + 14, 548]], 8, cream, 0.55);
  line(x + 44, 630, x + 84, 578, 6, woodDark);
  line(x + 56, 636, x + 96, 586, 6, woodDark);
}
servedBowl(128, red);
servedBowl(672, [52, 110, 150]);

// Two cat customers waiting at the counter corners, eyes on their bowls.
for (const [cx, flip] of [[66, 1], [734, -1]] as [number, number][]) {
  ellipse(cx, 762, 44, 40, ink);
  poly([[cx - 38, 738], [cx - 30, 700], [cx - 6, 728]], ink);
  poly([[cx + 38, 738], [cx + 30, 700], [cx + 6, 728]], ink);
  ellipse(cx + flip * 14, 752, 5, 7, glow);
  ellipse(cx - flip * 16, 752, 5, 7, glow);
  curve([[cx + flip * 40, 786], [cx + flip * 66, 770], [cx + flip * 62, 736]], 10, ink);
}

// Warm vignette to finish.
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 400, y - 400) / 566;
    if (d > 0.72) put(x, y, [16, 10, 12], Math.min(0.42, (d - 0.72) * 1.1));
  }

// PNG encoder on the standard library.
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf: Buffer): number {
  let c = -1;
  for (const b of buf) c = (c >>> 8) ^ crcTable[(c ^ b) & 0xff];
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "picture.png"), png);
console.log(`wrote ${join(outDir, "picture.png")} ${W}x${H} ${png.length} bytes`);
