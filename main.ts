// High Noon on the Rug — a wordless western, drawn pixel by pixel.
// No assets, no network: a tiny rasterizer paints the whole standoff,
// then a hand-rolled PNG encoder (node:zlib only) writes the frame.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const W = 1024;
const H = 1024;
type RGB = [number, number, number];

const frame = new Uint8Array(W * H * 3);

function put(x: number, y: number, c: RGB, a = 1): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const o = (iy * W + ix) * 3;
  frame[o] = frame[o] * (1 - a) + c[0] * a;
  frame[o + 1] = frame[o + 1] * (1 - a) + c[1] * a;
  frame[o + 2] = frame[o + 2] * (1 - a) + c[2] * a;
}

function disc(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    const t = (y - cy) / ry;
    if (Math.abs(t) > 1) continue;
    const half = rx * Math.sqrt(1 - t * t);
    for (let x = Math.floor(cx - half); x <= cx + half; x++) put(x, y, c, a);
  }
}

function ring(cx: number, cy: number, rx: number, ry: number, thick: number, c: RGB, a = 1): void {
  for (let y = Math.floor(cy - ry - thick); y <= cy + ry + thick; y++) {
    for (let x = Math.floor(cx - rx - thick); x <= cx + rx + thick; x++) {
      const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
      if (Math.abs(d - 1) * Math.min(rx, ry) <= thick / 2) put(x, y, c, a);
    }
  }
}

function poly(pts: [number, number][], c: RGB, a = 1): void {
  const ys = pts.map((p) => p[1]);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const hits: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, yy1] = pts[i];
      const [x2, yy2] = pts[(i + 1) % pts.length];
      if ((yy1 <= y && yy2 > y) || (yy2 <= y && yy1 > y)) {
        hits.push(x1 + ((y - yy1) / (yy2 - yy1)) * (x2 - x1));
      }
    }
    hits.sort((p, q) => p - q);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      for (let x = Math.floor(hits[i]); x <= hits[i + 1]; x++) put(x, y, c, a);
    }
  }
}

function stroke(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  for (let i = 0; i <= steps; i++) {
    disc(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, w / 2, w / 2, c, a);
  }
}

function box(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
  for (let yy = Math.floor(y); yy < y + h; yy++)
    for (let xx = Math.floor(x); xx < x + w; xx++) put(xx, yy, c, a);
}

function rbox(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1): void {
  box(x + r, y, w - 2 * r, h, c, a);
  box(x, y + r, w, h - 2 * r, c, a);
  disc(x + r, y + r, r, r, c, a);
  disc(x + w - r, y + r, r, r, c, a);
  disc(x + r, y + h - r, r, r, c, a);
  disc(x + w - r, y + h - r, r, r, c, a);
}

// deterministic speckle so carpet fibres / dust land the same every run
let seed = 3859;
function rnd(): number {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

// ---------- palette ----------
const INK: RGB = [43, 32, 38];
const WALL_TOP: RGB = [250, 214, 150];
const WALL_BOT: RGB = [240, 178, 110];
const CARPET: RGB = [176, 72, 52];
const CARPET_DK: RGB = [140, 52, 44];
const STREET: RGB = [222, 158, 96];
const TEAL: RGB = [32, 128, 138];
const TEAL_DK: RGB = [20, 88, 102];
const CREAM: RGB = [250, 240, 216];
const RED: RGB = [206, 48, 52];
const GOLD: RGB = [246, 190, 64];

// ---------- the room, dressed as a frontier town ----------
function paintRoom(): void {
  for (let y = 0; y < 560; y++) {
    const t = y / 560;
    const c: RGB = [
      WALL_TOP[0] + (WALL_BOT[0] - WALL_TOP[0]) * t,
      WALL_TOP[1] + (WALL_BOT[1] - WALL_TOP[1]) * t,
      WALL_TOP[2] + (WALL_BOT[2] - WALL_TOP[2]) * t,
    ];
    box(0, y, W, 1, c);
  }
  // noon sun blazing through the window, dead centre of town
  rbox(392, 46, 240, 300, 18, [120, 74, 52]);
  rbox(410, 64, 204, 264, 10, [255, 236, 170]);
  disc(512, 150, 58, 58, [255, 205, 70]);
  disc(512, 150, 44, 44, [255, 224, 110]);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    stroke(512 + Math.cos(ang) * 70, 150 + Math.sin(ang) * 70,
           512 + Math.cos(ang) * 92, 150 + Math.sin(ang) * 92, 7, GOLD, 0.85);
  }
  box(504, 64, 16, 264, [120, 74, 52]);
  box(410, 188, 204, 14, [120, 74, 52]);
  // light shaft spilling onto the rug street
  poly([[430, 346], [594, 346], [720, 900], [304, 900]], [255, 226, 150], 0.16);

  // wall clock: both hands straight up. High noon, obviously.
  disc(782, 128, 52, 52, [120, 74, 52]);
  disc(782, 128, 44, 44, CREAM);
  stroke(782, 128, 782, 92, 6, INK);
  stroke(782, 128, 796, 100, 9, INK);
  disc(782, 128, 6, 6, INK);

  // picture frame with a tiny desert scene (no words in this town)
  rbox(96, 84, 190, 140, 8, [110, 66, 46]);
  box(112, 100, 158, 108, [250, 205, 140]);
  disc(232, 132, 20, 20, GOLD);
  poly([[112, 208], [170, 150], [220, 208]], [196, 106, 66]);
  poly([[180, 208], [238, 162], [270, 208]], [168, 82, 56]);

  // sofa = the saloon, left; bookshelf = the general store, right
  rbox(28, 356, 300, 190, 26, [104, 62, 84]);
  rbox(48, 376, 122, 96, 18, [128, 80, 104]);
  rbox(182, 376, 122, 96, 18, [128, 80, 104]);
  rbox(28, 440, 56, 120, 22, [88, 50, 70]);
  rbox(272, 440, 56, 120, 22, [88, 50, 70]);
  rbox(84, 478, 190, 52, 14, [142, 92, 116]);
  // throw pillows slouched on the saloon sofa
  poly([[96, 452], [150, 436], [166, 492], [112, 508]], [206, 120, 84]);
  poly([[206, 436], [258, 452], [244, 508], [190, 492]], [84, 150, 140]);

  rbox(724, 300, 262, 246, 10, [96, 58, 40]);
  const bookCols: RGB[] = [[206, 48, 52], [32, 128, 138], [246, 190, 64], [110, 160, 80], [150, 90, 170], [240, 130, 60]];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 322 + shelf * 76;
    box(740, sy + 52, 230, 10, [72, 42, 28]);
    let bx = 746;
    while (bx < 950) {
      const bw = 16 + rnd() * 14;
      box(bx, sy + 52 - (38 + rnd() * 12), bw, 50, bookCols[Math.floor(rnd() * bookCols.length)]);
      bx += bw + 4;
    }
  }
  // potted cactus keeping watch by the store
  poly([[664, 512], [716, 512], [706, 566], [674, 566]], [190, 92, 58]);
  rbox(660, 500, 60, 18, 6, [168, 76, 48]);
  rbox(678, 408, 24, 100, 12, [70, 150, 84]);
  rbox(646, 436, 16, 44, 8, [70, 150, 84]);
  rbox(646, 436, 40, 16, 8, [70, 150, 84]);
  rbox(718, 424, 16, 50, 8, [70, 150, 84]);
  rbox(694, 458, 40, 16, 8, [70, 150, 84]);
  disc(690, 402, 9, 9, [240, 120, 150]);

  // floor lamp = the water tower, far left
  stroke(70, 560, 70, 300, 9, [90, 60, 44]);
  poly([[34, 300], [106, 300], [90, 226], [50, 226]], [246, 196, 92]);
  disc(70, 268, 16, 20, [255, 232, 160], 0.9);
}

// ---------- the rug: main street at noon ----------
function paintRug(): void {
  box(0, 540, W, H - 540, CARPET);
  // perspective border bands
  poly([[0, 540], [W, 540], [W, 576], [0, 576]], CARPET_DK);
  poly([[0, 966], [W, 966], [W, H], [0, H]], CARPET_DK);
  poly([[0, 540], [54, 540], [0, H]], CARPET_DK);
  poly([[W, 540], [970, 540], [W, H]], CARPET_DK);
  // worn dusty street down the middle where the duel happens
  poly([[330, 556], [694, 556], [880, 990], [144, 990]], STREET, 0.55);
  poly([[420, 556], [604, 556], [740, 990], [284, 990]], STREET, 0.35);
  // woven diamonds marching toward the horizon
  for (let row = 0; row < 5; row++) {
    const y = 596 + row * 86;
    const s = 12 + row * 5;
    for (let i = 0; i < 9; i++) {
      const x = 70 + i * 112 + (row % 2) * 52;
      poly([[x, y - s], [x + s * 1.5, y], [x, y + s], [x - s * 1.5, y]], [232, 170, 96], 0.38);
      disc(x, y, 4 + row, 3 + row * 0.6, CARPET_DK, 0.6);
    }
  }
  // carpet fibre speckle
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * W;
    const y = 545 + rnd() * (H - 545);
    put(x, y, rnd() > 0.5 ? [206, 104, 74] : [150, 62, 48], 0.5);
    put(x + 2, y + 1, [120, 48, 42], 0.35);
  }
  // long noon shadows reaching for each other
  poly([[210, 838], [470, 838], [640, 962], [330, 962]], [96, 36, 36], 0.4);
  poly([[700, 856], [856, 856], [700, 970], [560, 970]], [96, 36, 36], 0.4);
}

function dustPuff(cx: number, cy: number, s: number, a = 0.75): void {
  const col: RGB = [238, 206, 160];
  disc(cx, cy, s, s * 0.62, col, a);
  disc(cx - s * 0.7, cy + s * 0.18, s * 0.66, s * 0.45, col, a * 0.85);
  disc(cx + s * 0.72, cy + s * 0.14, s * 0.6, s * 0.42, col, a * 0.85);
  disc(cx + s * 0.1, cy - s * 0.4, s * 0.55, s * 0.4, [250, 226, 184], a * 0.8);
}

// ---------- rival one: the sheriff (round robot vacuum) ----------
function paintVacuum(): void {
  const cx = 296;
  const cy = 728;
  // spinning side brush, fanned like fingers over a holster (front, raised)
  for (let i = 0; i < 7; i++) {
    const ang = -1.15 + i * 0.27;
    const bx = cx + 178;
    const by = cy + 52;
    stroke(bx, by, bx + Math.cos(ang) * 96, by + Math.sin(ang) * 96 - 30, 10, GOLD);
    disc(bx + Math.cos(ang) * 96, by + Math.sin(ang) * 96 - 30, 9, 9, [255, 214, 110]);
  }
  // rear brush trailing in the dust
  for (let i = 0; i < 5; i++) {
    const ang = Math.PI - 0.55 + i * 0.28;
    stroke(cx - 200, cy + 66, cx - 200 + Math.cos(ang) * 74, cy + 66 + Math.sin(ang) * 54, 8, GOLD, 0.9);
  }
  // wheels gripping the rug
  disc(cx - 128, cy + 96, 34, 30, INK);
  disc(cx + 128, cy + 96, 34, 30, INK);
  disc(cx - 128, cy + 96, 14, 12, [120, 116, 124]);
  disc(cx + 128, cy + 96, 14, 12, [120, 116, 124]);
  // body: low disc, side wall then domed lid
  disc(cx, cy + 44, 208, 88, TEAL_DK);
  disc(cx, cy + 58, 208, 80, [16, 70, 84]);
  disc(cx, cy + 6, 208, 92, TEAL);
  disc(cx, cy - 8, 188, 78, [52, 152, 160]);
  disc(cx - 44, cy - 30, 128, 46, [96, 190, 196], 0.75);
  ring(cx, cy + 6, 208, 92, 7, INK, 0.55);
  // bumper strip facing the sock, scuffed from past duels
  poly([[cx + 136, cy - 42], [cx + 204, cy + 6], [cx + 188, cy + 62], [cx + 124, cy + 42]], [24, 96, 110]);
  stroke(cx + 196, cy - 6, cx + 210, cy + 26, 6, [200, 220, 220], 0.8);
  stroke(cx + 178, cy + 22, cx + 192, cy + 46, 5, [200, 220, 220], 0.7);
  // sheriff star badge riveted to the lid
  const sx = cx - 118;
  const sy = cy - 26;
  const star: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 34 : 15;
    star.push([sx + Math.cos(ang) * r, sy + Math.sin(ang) * r * 0.82]);
  }
  poly(star, GOLD);
  disc(sx, sy, 8, 7, [206, 140, 40]);
  // lidar turret = the hat, tipped low over narrowed sensor eyes
  disc(cx + 26, cy - 78, 86, 30, TEAL_DK);
  rbox(cx - 52, cy - 128, 156, 58, 24, [28, 104, 118]);
  disc(cx + 26, cy - 128, 78, 24, [52, 140, 150]);
  // hat brim shadow line
  disc(cx + 26, cy - 84, 96, 20, [14, 62, 76], 0.85);
  // narrowed glowing eyes under the brim, locked on the sock
  disc(cx + 58, cy - 94, 20, 10, [255, 214, 80]);
  disc(cx + 104, cy - 90, 17, 9, [255, 214, 80]);
  stroke(cx + 34, cy - 114, cx + 80, cy - 104, 10, INK);
  stroke(cx + 126, cy - 108, cx + 86, cy - 102, 10, INK);
  // cliff sensors + power button + dustbin seam: honest machine details
  disc(cx + 168, cy + 52, 12, 9, [16, 40, 52]);
  disc(cx + 128, cy + 74, 12, 9, [16, 40, 52]);
  disc(cx - 30, cy - 44, 15, 11, [24, 96, 110]);
  ring(cx - 30, cy - 44, 9, 7, 4, [190, 240, 240], 0.9);
  stroke(cx - 196, cy + 30, cx - 60, cy + 66, 5, TEAL_DK, 0.8);
  // main roller brush peeking underneath, bristles loaded with lint
  for (let i = 0; i < 9; i++) {
    const x = cx - 90 + i * 22;
    stroke(x, cy + 112, x + 8, cy + 130, 6, [214, 120, 70], 0.85);
  }
  dustPuff(cx - 238, cy + 116, 40);
  dustPuff(cx - 170, cy + 136, 30, 0.6);
  dustPuff(cx + 240, cy + 122, 26, 0.55);
}

// ---------- rival two: the outlaw (one stubborn sock) ----------
function paintSock(): void {
  // upright L: cuff high, leg leaning back, toe planted toward the sheriff
  const body: [number, number][] = [
    [758, 430], [850, 414], [866, 560], [884, 700], [880, 790],
    [806, 838], [690, 850], [636, 822], [640, 764], [700, 730],
    [742, 664], [748, 540],
  ];
  poly(body, CREAM);
  // shading down the back of the leg + under the arch
  poly([[850, 414], [866, 560], [884, 700], [880, 790], [840, 822], [826, 640], [818, 470]], [232, 210, 182]);
  poly([[640, 764], [700, 730], [742, 664], [756, 716], [716, 786], [652, 812]], [238, 220, 192]);
  // heel bulge, lumpy and proud
  disc(852, 742, 44, 58, [244, 228, 200]);
  disc(864, 726, 26, 38, [250, 240, 216]);
  // toe cap in outlaw red, scuffed at the tip
  poly([[636, 822], [640, 764], [700, 730], [722, 758], [700, 830], [664, 842]], RED);
  disc(652, 796, 22, 30, [222, 78, 74]);
  // cuff stripes (ribbed) — the sock's war paint
  poly([[758, 430], [850, 414], [854, 452], [760, 468]], RED);
  poly([[760, 482], [856, 466], [858, 494], [762, 510]], TEAL);
  poly([[762, 524], [860, 508], [862, 534], [764, 550]], GOLD);
  for (let i = 0; i < 8; i++) {
    const x = 772 + i * 11;
    stroke(x, 430 - i * 1.6, x + 3, 500 - i * 1.6, 4, [120, 90, 70], 0.28);
  }
  // knitted stitch rows across leg and foot
  for (let r = 0; r < 7; r++) {
    const y = 576 + r * 34;
    for (let i = 0; i < 7; i++) {
      const x = 766 + i * 15 + (r % 2) * 7;
      stroke(x, y, x + 7, y + 8, 3.5, [206, 182, 150], 0.8);
      stroke(x + 7, y + 8, x + 14, y, 3.5, [206, 182, 150], 0.8);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 706 + i * 26;
    stroke(x, 776, x + 10, 788, 3.5, [206, 182, 150], 0.8);
    stroke(x + 10, 788, x + 20, 776, 3.5, [206, 182, 150], 0.8);
  }
  // outline so the silhouette pops at thumbnail size
  const outline: [number, number][] = [...body, body[0]];
  for (let i = 0; i + 1 < outline.length; i++) {
    stroke(outline[i][0], outline[i][1], outline[i + 1][0], outline[i + 1][1], 7, [96, 62, 54], 0.75);
  }
  // bandana knot at the cuff, tails fluttering
  disc(858, 448, 20, 18, RED);
  poly([[866, 462], [912, 500], [884, 522], [856, 486]], RED);
  poly([[852, 466], [876, 528], [846, 534], [838, 484]], [178, 36, 44]);
  disc(858, 448, 8, 7, [150, 28, 36]);
  // one narrowed eye + furious stitched brow, staring down the vacuum
  disc(792, 606, 15, 16, [255, 255, 252]);
  disc(784, 608, 7, 8, INK);
  stroke(762, 574, 806, 592, 10, INK);
  // gritted stitched mouth
  stroke(756, 656, 802, 648, 6, [96, 62, 54]);
  for (let i = 0; i < 4; i++) stroke(764 + i * 11, 650, 764 + i * 11, 662, 4, [96, 62, 54]);
  // sweat drops flying — brave, but it knows the odds
  for (const [x, y, s] of [[740, 496, 12], [750, 434, 10]] as [number, number, number][]) {
    poly([[x, y - s * 1.7], [x + s * 0.8, y + s * 0.5], [x - s * 0.8, y + s * 0.5]], [110, 200, 235]);
    disc(x, y + s * 0.35, s * 0.78, s * 0.78, [110, 200, 235]);
    disc(x - s * 0.25, y + s * 0.1, s * 0.28, s * 0.28, [210, 244, 255]);
  }
  // trembling motion ticks at the toe
  for (const [x, y] of [[612, 740], [600, 796], [618, 850]] as [number, number][]) {
    stroke(x, y, x - 18, y - 6, 6, INK, 0.45);
  }
  dustPuff(872, 846, 34);
  dustPuff(700, 862, 28, 0.6);
}

// ---------- the tumbleweed: a dust bunny crossing between them ----------
function paintDustBunny(): void {
  const cx = 586;
  const cy = 686;
  dustPuff(cx - 84, cy + 26, 20, 0.45);
  dustPuff(cx - 122, cy + 34, 14, 0.32);
  disc(cx, cy + 44, 62, 14, [96, 36, 36], 0.35);
  // tangled hairball body: overlapping grey loops
  for (let i = 0; i < 46; i++) {
    const ang = rnd() * Math.PI * 2;
    const r = 10 + rnd() * 30;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r * 0.82;
    ring(x, y, 12 + rnd() * 20, 9 + rnd() * 15, 4.5,
      rnd() > 0.45 ? [168, 158, 150] : [120, 110, 104], 0.9);
  }
  disc(cx, cy, 26, 22, [186, 176, 166], 0.85);
  for (let i = 0; i < 30; i++) {
    const ang = rnd() * Math.PI * 2;
    stroke(cx + Math.cos(ang) * 22, cy + Math.sin(ang) * 18,
           cx + Math.cos(ang) * (40 + rnd() * 16), cy + Math.sin(ang) * (32 + rnd() * 14),
           3.5, [140, 130, 122], 0.8);
  }
  // a lost hairpin and a crumb riding along for the journey
  stroke(cx - 18, cy - 34, cx + 16, cy - 46, 5, GOLD);
  disc(cx + 30, cy + 18, 9, 8, [214, 160, 96]);
  dustPuff(cx - 78, cy + 40, 24, 0.55);
}

// crows on the lamp and shelf, waiting to see who drops first
function crow(x: number, y: number, flip: number): void {
  disc(x, y, 26, 17, [52, 46, 60]);
  disc(x + flip * 24, y - 14, 13, 12, [52, 46, 60]);
  poly([[x + flip * 34, y - 16], [x + flip * 52, y - 10], [x + flip * 34, y - 6]], GOLD);
  disc(x + flip * 27, y - 17, 3.5, 3.5, [255, 240, 200]);
  poly([[x - flip * 20, y - 4], [x - flip * 52, y + 16], [x - flip * 14, y + 14]], [40, 34, 48]);
  stroke(x - 4, y + 16, x - 4, y + 28, 4, INK);
  stroke(x + 8, y + 16, x + 8, y + 28, 4, INK);
}

// ---------- PNG writer (filterless rows, zlib does the work) ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, body, tail]);
}

function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(frame.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- showdown ----------
paintRoom();
paintRug();
crow(70, 198, 1);
crow(880, 272, -1);
paintVacuum();
paintSock();
paintDustBunny();
// the glint where two narrowed gazes collide, mid-street
for (const [dx, dy] of [[0, -26], [0, 26], [-26, 0], [26, 0], [-17, -17], [17, 17], [17, -17], [-17, 17]] as [number, number][]) {
  stroke(566, 612, 566 + dx, 612 + dy, 5, [255, 226, 130], 0.9);
}
disc(566, 612, 7, 7, [255, 244, 190]);
// faint heat wisps curling off the street between the rivals
for (let i = 0; i < 4; i++) {
  const x = 452 + i * 40;
  for (let t = 0; t <= 20; t++) {
    put(x + Math.sin(t / 3.2) * 7, 648 - t * 3.4, [255, 242, 205], 0.30 - t * 0.011);
    put(x + Math.sin(t / 3.2) * 7 + 2, 648 - t * 3.4, [255, 242, 205], 0.22 - t * 0.009);
  }
}
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 512, y - 560) / 760;
    if (d > 0.72) put(x, y, [70, 30, 30], Math.min(0.34, (d - 0.72) * 0.85));
  }
}

const outPath = process.env.OUTPUT_PATH ?? "/output/entry.png";
mkdirSync(dirname(outPath), { recursive: true });
const png = encodePng();
writeFileSync(outPath, png);
console.log(`wrote ${outPath} ${W}x${H} ${png.length} bytes`);
