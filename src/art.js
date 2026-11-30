// All pixel art is generated in code, so the prototype has no external image files
// and no copyright worries. Later we can swap in hand-made or AI-made sprite sheets.
//
// Polish techniques used here:
//  - "sel-out": edge pixels of every sprite are darkened versions of their own colour (soft outline)
//  - three-tone shading (light / mid / dark) with light from the upper left
//  - autotiled edges for paths, water and sand (16 variants each, picked by neighbours)

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const R = (c, col, x, y, w, h) => { c.fillStyle = hex(col); c.fillRect(x, y, w, h); };
const RA = (c, rgba, x, y, w, h) => { c.fillStyle = rgba; c.fillRect(x, y, w, h); };
const ch = (col, s) => (col >> s) & 255;
const mixc = (col, f, add = 0) => {
  const m = (s) => Math.max(0, Math.min(255, Math.floor(ch(col, s) * f + add)));
  return (m(16) << 16) | (m(8) << 8) | m(0);
};
const dk = (col, f = 0.78) => mixc(col, f);
const lt = (col, f = 1.25) => mixc(col, f, 14);

function mk(scene, key, w, h, draw, filter = true) {
  const tex = scene.textures.createCanvas(key, w, h);
  const c = tex.getContext();
  c.imageSmoothingEnabled = false;
  draw(c);
  tex.refresh();
  if (filter) tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return tex;
}

// Soft outline: any opaque pixel touching a transparent pixel (or the frame edge) becomes a darker copy of itself.
function selout(c, x0, y0, w, h, f = 0.5) {
  const img = c.getImageData(x0, y0, w, h), d = img.data;
  const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]);
  const edge = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (a(x, y) > 200 && (a(x - 1, y) < 200 || a(x + 1, y) < 200 || a(x, y - 1) < 200 || a(x, y + 1) < 200)) {
        edge.push((y * w + x) * 4);
      }
    }
  }
  for (const i of edge) { d[i] = Math.floor(d[i] * f); d[i + 1] = Math.floor(d[i + 1] * f); d[i + 2] = Math.floor(d[i + 2] * f); }
  c.putImageData(img, x0, y0);
}

// ---------- Tileset ----------
// 16 columns x 5 rows of 16px tiles. Tile index = row * 16 + column.
//  row 0: 0-2 grass, 3-7 flowers/decor, 8 soil
//  row 1: path (16 + edge mask)      row 2: water A (32 + mask)
//  row 3: water B (48 + mask)        row 4: sand (64 + wet-edge mask)
// Edge mask bits: N=1, E=2, S=4, W=8
export const TILE = {
  grass: [0, 1, 2],
  decor: [3, 4, 5, 6, 7],
  soil: 8,
  path: (m) => 16 + m,
  waterA: (m) => 32 + m,
  waterB: (m) => 48 + m,
  sand: (m) => 64 + m,
  floor: 80,
  wall: 81,
  rug: 82,
};

function grassBase(c, ox, oy, seed, mode) {
  const r = rng(seed);
  R(c, 0x7cc062, ox, oy, 16, 16);
  for (let i = 0; i < 3; i++) R(c, 0x86c96a, ox + ((r() * 13) | 0), oy + ((r() * 13) | 0), 3, 2);
  for (let i = 0; i < 8; i++) R(c, 0x6cb254, ox + ((r() * 15) | 0), oy + ((r() * 15) | 0), 1, 1);
  if (mode === 'tufts') {
    for (let i = 0; i < 3; i++) {
      const x = ox + 2 + ((r() * 11) | 0), y = oy + 3 + ((r() * 9) | 0);
      R(c, 0x9bdc7c, x, y, 1, 2); R(c, 0x9bdc7c, x + 2, y + 1, 1, 1); R(c, 0x5fa648, x + 1, y + 1, 1, 1);
    }
  }
  if (mode === 'dark') for (let i = 0; i < 6; i++) R(c, 0x62a84b, ox + ((r() * 13) | 0), oy + ((r() * 14) | 0), 2, 1);
}

function flower(c, x, y, petal, center) {
  R(c, petal, x - 1, y, 3, 1); R(c, petal, x, y - 1, 1, 3); R(c, center, x, y, 1, 1);
  R(c, 0x4f9a3f, x, y + 2, 1, 1);
}

function pathTile(c, ox, oy, m) {
  const r = rng(3);
  R(c, 0xe2c493, ox, oy, 16, 16);
  for (let i = 0; i < 10; i++) R(c, 0xd0a978, ox + ((r() * 15) | 0), oy + ((r() * 15) | 0), 1, 1);
  for (let i = 0; i < 5; i++) R(c, 0xeed3a6, ox + ((r() * 14) | 0), oy + ((r() * 15) | 0), 2, 1);
  for (let i = 0; i < 2; i++) {
    const x = ox + 2 + ((r() * 11) | 0), y = oy + 2 + ((r() * 11) | 0);
    R(c, 0xcdb08a, x, y - 1, 2, 1); R(c, 0xb99468, x, y, 2, 1);
  }
  const gr = 0x7cc062, rim = 0xc49c63, rim2 = 0xd8b985, re = rng(100 + m);
  const blades = (fn) => { for (let i = 0; i < 16; i++) if (re() < 0.35) fn(i); };
  if (m & 1) { R(c, rim, ox, oy, 16, 1); R(c, rim2, ox, oy + 1, 16, 1); blades((i) => R(c, gr, ox + i, oy, 1, 1)); }
  if (m & 4) { R(c, rim2, ox, oy + 14, 16, 1); R(c, rim, ox, oy + 15, 16, 1); blades((i) => R(c, gr, ox + i, oy + 15, 1, 1)); }
  if (m & 8) { R(c, rim, ox, oy, 1, 16); R(c, rim2, ox + 1, oy, 1, 16); blades((i) => R(c, gr, ox, oy + i, 1, 1)); }
  if (m & 2) { R(c, rim2, ox + 14, oy, 1, 16); R(c, rim, ox + 15, oy, 1, 16); blades((i) => R(c, gr, ox + 15, oy + i, 1, 1)); }
  if ((m & 1) && (m & 8)) R(c, gr, ox, oy, 1, 1);
  if ((m & 1) && (m & 2)) R(c, gr, ox + 15, oy, 1, 1);
  if ((m & 4) && (m & 8)) R(c, gr, ox, oy + 15, 1, 1);
  if ((m & 4) && (m & 2)) R(c, gr, ox + 15, oy + 15, 1, 1);
}

function waterTile(c, ox, oy, m, f) {
  R(c, 0x4fa8da, ox, oy, 16, 16);
  R(c, 0x56b0e0, ox + 2, oy + 6, 12, 4);
  const lines = f ? [[6, 4, 5], [1, 10, 5], [9, 13, 4]] : [[2, 4, 5], [9, 10, 5], [4, 13, 4]];
  for (const [x, y, w] of lines) { R(c, 0x8ad0f0, ox + x, oy + y, w, 1); R(c, 0x3f95c9, ox + x + 1, oy + y + 1, w - 1, 1); }
  const foam = (fn) => { for (let i = 0; i < 16; i++) fn(i, (i + f * 2) % 4 !== 0); };
  if (m & 1) foam((i, on) => { if (on) R(c, 0xe6f7fd, ox + i, oy, 1, 1); R(c, 0x9fd9f2, ox + i, oy + 1, 1, 1); });
  if (m & 4) foam((i, on) => { if (on) R(c, 0xe6f7fd, ox + i, oy + 15, 1, 1); R(c, 0x9fd9f2, ox + i, oy + 14, 1, 1); });
  if (m & 8) foam((i, on) => { if (on) R(c, 0xe6f7fd, ox, oy + i, 1, 1); R(c, 0x9fd9f2, ox + 1, oy + i, 1, 1); });
  if (m & 2) foam((i, on) => { if (on) R(c, 0xe6f7fd, ox + 15, oy + i, 1, 1); R(c, 0x9fd9f2, ox + 14, oy + i, 1, 1); });
}

function sandTile(c, ox, oy, m) {
  const r = rng(4);
  R(c, 0xf2e2ab, ox, oy, 16, 16);
  for (let i = 0; i < 10; i++) R(c, 0xe3cf92, ox + ((r() * 15) | 0), oy + ((r() * 15) | 0), 1, 1);
  for (let i = 0; i < 3; i++) R(c, 0xfaf0c8, ox + ((r() * 14) | 0), oy + ((r() * 15) | 0), 2, 1);
  const wet = 0xe0cb8c, wet2 = 0xcdb676;
  if (m & 1) { R(c, wet, ox, oy, 16, 3); R(c, wet2, ox, oy, 16, 1); }
  if (m & 4) { R(c, wet, ox, oy + 13, 16, 3); R(c, wet2, ox, oy + 15, 16, 1); }
  if (m & 8) { R(c, wet, ox, oy, 3, 16); R(c, wet2, ox, oy, 1, 16); }
  if (m & 2) { R(c, wet, ox + 13, oy, 3, 16); R(c, wet2, ox + 15, oy, 1, 16); }
}

function drawTiles(c) {
  grassBase(c, 0, 0, 1, 'plain');
  grassBase(c, 16, 0, 2, 'tufts');
  grassBase(c, 32, 0, 9, 'dark');
  grassBase(c, 48, 0, 5, 'plain'); flower(c, 51, 5, 0xf48fb1, 0xfff3a0); flower(c, 59, 11, 0xf48fb1, 0xfff3a0);
  grassBase(c, 64, 0, 6, 'plain'); flower(c, 69, 11, 0xffe066, 0xffffff); flower(c, 76, 4, 0xffe066, 0xffffff);
  grassBase(c, 80, 0, 7, 'plain'); flower(c, 84, 6, 0xffffff, 0xffd84d); flower(c, 91, 11, 0xd0b8ff, 0xffffff);
  grassBase(c, 96, 0, 8, 'plain');
  for (const [x, y] of [[100, 5], [107, 10]]) { R(c, 0x4f9a3f, x, y, 1, 1); R(c, 0x4f9a3f, x + 1, y - 1, 1, 1); R(c, 0x4f9a3f, x - 1, y - 1, 1, 1); R(c, 0x62b04f, x, y - 1, 1, 1); }
  grassBase(c, 112, 0, 10, 'plain');
  R(c, 0x9a9fae, 116, 9, 3, 2); R(c, 0xc3c7d2, 116, 9, 2, 1); R(c, 0x80869a, 123, 4, 2, 2); R(c, 0xb0b5c4, 123, 4, 1, 1);
  // soil
  R(c, 0x9a6a45, 128, 0, 16, 16);
  for (const y of [3, 7, 11, 15]) { R(c, 0x7b4f30, 128, y, 16, 1); R(c, 0xb08057, 128, y - 1, 16, 1); }
  const rs = rng(8);
  for (let i = 0; i < 6; i++) R(c, 0xc08d62, 128 + ((rs() * 15) | 0), (rs() * 15) | 0, 1, 1);

  for (let m = 0; m < 16; m++) {
    pathTile(c, m * 16, 16, m);
    waterTile(c, m * 16, 32, m, 0);
    waterTile(c, m * 16, 48, m, 1);
    sandTile(c, m * 16, 64, m);
  }
  // row 5: interior floor, wall, rug
  R(c, 0xd9a86c, 0, 80, 16, 16);
  for (const y of [3, 7, 11, 15]) { R(c, 0xb98450, 0, 80 + y, 16, 1); }
  for (const [x, y] of [[4, 80], [11, 84], [6, 88], [13, 92]]) R(c, 0xb98450, x, y, 1, 4);
  R(c, 0xe6bb82, 1, 81, 6, 1); R(c, 0xe6bb82, 9, 89, 6, 1);
  R(c, 0xe9d8b4, 16, 80, 16, 16);
  R(c, 0xd2bd92, 16, 80, 16, 3); R(c, 0xc0a77a, 16, 90, 16, 1); R(c, 0x8a5a2f, 16, 93, 16, 3); R(c, 0xa8744a, 16, 93, 16, 1);
  for (const x of [20, 28]) R(c, 0xd8c79e, 16 + (x - 16), 84, 1, 5);
  R(c, 0xc9626b, 32, 80, 16, 16); R(c, 0xe2858c, 33, 81, 14, 14); R(c, 0xf3c6a0, 35, 83, 10, 10); R(c, 0xe2858c, 37, 85, 6, 6);
}

// ---------- Props ----------
function drawTree(c) {
  RA(c, 'rgba(0,0,0,0.16)', 2, 21, 12, 2);
  const r = rng(21);
  const spans = [[1, 5, 10], [2, 3, 12], [3, 2, 13], [4, 1, 14], [5, 1, 14], [6, 1, 14], [7, 1, 14], [8, 1, 14], [9, 1, 14], [10, 2, 13], [11, 3, 12], [12, 5, 10]];
  const light = 0x74c673, mid = 0x4fa254, dark = 0x35803f;
  for (const [y, x0, x1] of spans) {
    for (let x = x0; x <= x1; x++) {
      const t = (x - 8) + (y - 6);
      let col = t < -4 ? light : t > 3 ? dark : mid;
      const n = r();
      if (n < 0.12) col = col === dark ? mid : col === mid ? light : 0x8fdc88;
      else if (n > 0.9) col = col === light ? mid : dark;
      R(c, col, x, y, 1, 1);
    }
  }
  R(c, 0x35803f, 4, 12, 8, 1);
  R(c, 0x7a5230, 7, 13, 3, 8);
  R(c, 0x95683c, 7, 13, 1, 8);
  R(c, 0x5e3d22, 9, 13, 1, 8);
  R(c, 0x7a5230, 6, 20, 5, 1);
  selout(c, 0, 0, 16, 24);
}

function drawPine(c) {
  RA(c, 'rgba(0,0,0,0.16)', 3, 21, 10, 2);
  const tiers = [[0, 6, 2, 8], [5, 12, 4, 12], [10, 18, 6, 14]];
  const light = 0x4fae6b, mid = 0x2f8a52, dark = 0x226c42;
  for (const [y0, y1, w0, w1] of tiers) {
    for (let y = y0; y <= y1; y++) {
      const w = Math.round((w0 + ((w1 - w0) * (y - y0)) / (y1 - y0)) / 2) * 2;
      const x0 = 8 - w / 2;
      for (let x = x0; x < x0 + w; x++) {
        const rel = (x - x0) / w;
        R(c, rel < 0.3 ? light : rel > 0.7 ? dark : mid, x, y, 1, 1);
      }
    }
  }
  R(c, 0x7a5230, 7, 18, 3, 4);
  R(c, 0x5e3d22, 9, 18, 1, 4);
  selout(c, 0, 0, 16, 24);
}

function drawBush(c) {
  RA(c, 'rgba(0,0,0,0.16)', 2, 14, 12, 1);
  const spans = [[6, 4, 11], [7, 3, 12], [8, 2, 13], [9, 1, 14], [10, 1, 14], [11, 1, 14], [12, 2, 13], [13, 3, 12]];
  const r = rng(31);
  for (const [y, x0, x1] of spans) {
    for (let x = x0; x <= x1; x++) {
      const t = (x - 8) + (y - 9);
      let col = t < -3 ? 0x6cc26c : t > 2 ? 0x2f7d3f : 0x4a9e50;
      if (r() < 0.1) col = lt(col);
      R(c, col, x, y, 1, 1);
    }
  }
  for (const [x, y] of [[5, 9], [9, 10], [11, 8], [7, 12]]) R(c, 0xe8587a, x, y, 1, 1);
  selout(c, 0, 0, 16, 16);
}

function drawRock(c) {
  RA(c, 'rgba(0,0,0,0.16)', 2, 14, 12, 1);
  const spans = [[7, 5, 10], [8, 3, 12], [9, 2, 13], [10, 1, 14], [11, 1, 14], [12, 2, 13], [13, 3, 12]];
  for (const [y, x0, x1] of spans) {
    for (let x = x0; x <= x1; x++) {
      const t = (x - 7) + (y - 9);
      R(c, t < -2 ? 0xbcc1cd : t > 3 ? 0x6c7386 : 0x8e95a6, x, y, 1, 1);
    }
  }
  R(c, 0xdde1ea, 5, 8, 2, 1);
  R(c, 0x5a6074, 8, 11, 3, 1); R(c, 0x5a6074, 10, 12, 1, 1);
  selout(c, 0, 0, 16, 16);
}

function drawFence(c) {
  RA(c, 'rgba(0,0,0,0.15)', 1, 15, 14, 1);
  R(c, 0xc99266, 4, 7, 9, 2); R(c, 0x9c6b42, 4, 9, 9, 1);
  R(c, 0xc99266, 4, 11, 9, 2); R(c, 0x9c6b42, 4, 13, 9, 1);
  for (const x of [1, 12]) {
    R(c, 0xa8744a, x, 5, 3, 10);
    R(c, 0xd6a578, x, 4, 3, 1);
    R(c, 0xc99266, x, 5, 1, 10);
    R(c, 0x7f5532, x + 2, 5, 1, 10);
  }
  selout(c, 0, 0, 16, 16);
}

function drawSign(c) {
  RA(c, 'rgba(0,0,0,0.15)', 4, 15, 8, 1);
  R(c, 0x8a5a2f, 7, 8, 2, 8);
  R(c, 0xa8744a, 7, 8, 1, 8);
  R(c, 0x8a5a2f, 1, 1, 13, 8);
  R(c, 0xe3b678, 2, 2, 11, 6);
  R(c, 0xefc994, 2, 2, 11, 1);
  R(c, 0x8a5a2f, 4, 4, 7, 1);
  R(c, 0x8a5a2f, 4, 6, 5, 1);
  R(c, 0x8a5a2f, 14, 3, 1, 4); R(c, 0x8a5a2f, 15, 4, 1, 2);
  selout(c, 0, 0, 16, 16);
}

function drawHouse(c) {
  RA(c, 'rgba(0,0,0,0.20)', 2, 61, 76, 3);
  // chimney
  R(c, 0xa65f4e, 56, 2, 8, 16);
  for (let y = 4; y < 18; y += 3) R(c, 0x8c4c3e, 56, y, 8, 1);
  R(c, 0x8c4c3e, 60, 5, 1, 3); R(c, 0x8c4c3e, 58, 8, 1, 3);
  R(c, 0x6b3b30, 55, 1, 10, 3); R(c, 0x85503f, 55, 1, 10, 1);
  // roof with shingles
  for (let y = 0; y < 27; y++) {
    const inset = Math.max(0, 14 - y);
    const band = Math.floor(y / 4);
    const base = y % 4 === 3 ? 0x9d3f35 : 0xc9574a;
    R(c, base, inset, y, 80 - inset * 2, 1);
    if (y % 4 !== 3) {
      for (let x = inset + ((band % 2) * 3); x < 80 - inset; x += 6) R(c, 0xb04a3f, x, y, 1, 1);
      R(c, 0xd9705f, inset + 1, y, 3, 1);
    }
  }
  R(c, 0xe58a78, 14, 0, 52, 1);
  RA(c, 'rgba(0,0,0,0.20)', 4, 27, 72, 3);
  // walls
  R(c, 0xf3e4c6, 4, 27, 72, 37);
  const rw = rng(41);
  for (let k = 0; k < 9; k++) R(c, 0xe3cfa6, 4 + 8 * k, 30, 1, 27);
  for (let i = 0; i < 40; i++) R(c, 0xe9d8b4, 5 + ((rw() * 70) | 0), 30 + ((rw() * 26) | 0), 1, 1);
  R(c, 0xd8c39a, 4, 27, 2, 31); R(c, 0xd8c39a, 74, 27, 2, 31);
  // stone base
  R(c, 0xb4a487, 4, 56, 72, 8);
  for (let x = 4; x < 76; x += 8) { R(c, 0x968867, x, 56, 1, 4); R(c, 0x968867, x + 4, 60, 1, 4); }
  R(c, 0x968867, 4, 60, 72, 1);
  R(c, 0xcdbf9f, 4, 56, 72, 1);
  // door with arch
  R(c, 0x6e4526, 31, 37, 18, 27);
  R(c, 0x6e4526, 33, 35, 14, 2);
  R(c, 0x8d5a34, 33, 38, 14, 26);
  R(c, 0x8d5a34, 34, 37, 12, 1);
  for (const x of [37, 41, 45]) R(c, 0x754a29, x, 38, 1, 26);
  R(c, 0xa56d41, 33, 38, 1, 26);
  R(c, 0x9fd8f0, 36, 40, 8, 5); R(c, 0x6e4526, 39, 40, 2, 5); R(c, 0x6e4526, 36, 42, 8, 1);
  R(c, 0xf2c14e, 43, 53, 2, 2);
  R(c, 0xb0a28b, 29, 62, 22, 2); R(c, 0x968867, 29, 63, 22, 1);
  // wall lantern
  R(c, 0x5a3a22, 52, 41, 1, 3); R(c, 0x5a3a22, 51, 40, 4, 1);
  R(c, 0xf7d46a, 51, 44, 4, 5); R(c, 0xfff0b0, 52, 45, 2, 2); R(c, 0x5a3a22, 51, 49, 4, 1);
  // windows
  for (const wx of [10, 60]) {
    R(c, 0x6e4526, wx, 35, 14, 14);
    R(c, 0xb9e6f7, wx + 2, 37, 10, 4);
    R(c, 0x8ccfe8, wx + 2, 41, 10, 5);
    R(c, 0xdff6ff, wx + 2, 37, 3, 1);
    R(c, 0x6e4526, wx + 6, 37, 2, 9);
    R(c, 0x6e4526, wx + 2, 41, 10, 1);
    R(c, 0xe58fa0, wx + 2, 37, 2, 6); R(c, 0xe58fa0, wx + 10, 37, 2, 6);
    R(c, 0x5a3a22, wx - 1, 48, 16, 3);
    R(c, 0x4f9a3f, wx, 47, 14, 1);
    for (let i = 0; i < 4; i++) R(c, [0xf48fb1, 0xffe066, 0xffffff, 0xf48fb1][i], wx + 1 + i * 3, 46, 2, 1);
  }
  selout(c, 0, 0, 80, 64, 0.55);
}

function drawHeart(c) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  rows.forEach((row, y) => [...row].forEach((chr, x) => { if (chr === '#') R(c, 0xf0627f, x, y, 1, 1); }));
  R(c, 0xffb3c4, 1, 1, 1, 1);
}

function drawSmoke(c) {
  RA(c, 'rgba(255,255,255,0.85)', 1, 0, 3, 5);
  RA(c, 'rgba(255,255,255,0.85)', 0, 1, 5, 3);
}

// ---------- People ----------
function person(c, ox, dir, step, o = {}) {
  const skin = o.skin ?? 0xf1c9a0, skinD = dk(skin, 0.86), hair = o.hair ?? 0x5a3a22, hairHi = lt(hair, 1.5);
  const shirt = o.shirt ?? 0x3f8f9a, pants = o.pants ?? 0x4a4e69, shoe = 0x2b2b3a, eye = 0x2b2b3a;
  const long = !!o.long, dress = !!o.dress, blush = 0xf3a58f, mouth = 0xb5735a;
  const P = (col, x, y, w, h) => R(c, col, ox + x, y, w, h);
  RA(c, 'rgba(0,0,0,0.18)', ox + 3, 15, 10, 1);

  if (dir === 'left') {
    c.save();
    c.translate(2 * ox + 16, 0);
    c.scale(-1, 1);
    person(c, ox, 'right', step, o);
    c.restore();
    return;
  }

  const hatTop = () => {
    if (o.hat) { P(o.hat, 5, 0, 6, 2); P(dk(o.hat, 0.85), 2, 2, 12, 1); P(lt(o.hat, 1.2), 6, 0, 3, 1); }
    if (o.cap) { P(o.cap, 4, 1, 8, 2); P(dk(o.cap, 0.8), 4, 3, 8, 1); P(lt(o.cap, 1.25), 5, 1, 3, 1); }
  };

  if (dir === 'down' || dir === 'up') {
    if (dress) {
      P(shirt, 4, 11, 8, 3); P(dk(shirt), 4, 13, 8, 1);
      P(skin, 5, 14, 2, 1); P(skin, 9, 14, 2, 1);
      P(shoe, 5, 15, 2, 1); P(shoe, 9, 15, 2, 1);
    } else {
      P(pants, 5, 12, 6, 2); P(dk(pants), 8, 12, 1, 2);
      P(shoe, 5, step === 1 ? 15 : 14, 2, step === 1 ? 1 : 2);
      P(shoe, 9, step === 2 ? 15 : 14, 2, step === 2 ? 1 : 2);
    }
    P(shirt, 4, 8, 8, 4);
    P(lt(shirt, 1.25), 6, 8, 4, 1);
    P(dk(shirt), 4, 11, 8, 1);
    P(shirt, 3, 8, 1, 3); P(shirt, 12, 8, 1, 3);
    P(skin, 3, 11, 1, 1); P(skin, 12, 11, 1, 1);
    if (dir === 'down') {
      if (o.apron) { P(0xf5f0e6, 5, 9, 6, 5); P(0xdcd5c4, 5, 13, 6, 1); }
      P(skinD, 7, 8, 2, 1);
      P(skin, 4, 2, 8, 6);
      if (!o.hat) {
        P(hair, 4, 1, 8, 2); P(hair, 3, 2, 1, 4); P(hair, 12, 2, 1, 4);
        P(hair, 4, 3, 3, 1); P(hair, 9, 3, 3, 1); P(hair, 4, 4, 1, 2); P(hair, 11, 4, 1, 2);
        P(hairHi, 5, 1, 3, 1);
      } else { P(hair, 4, 3, 8, 1); }
      P(eye, 6, 5, 1, 2); P(eye, 9, 5, 1, 2);
      P(blush, 5, 7, 1, 1); P(blush, 10, 7, 1, 1);
      P(mouth, 7, 7, 2, 1);
      if (o.beard) { P(o.beard, 5, 7, 6, 2); P(dk(o.beard, 0.85), 6, 8, 4, 1); }
      if (long) { P(hair, 3, 3, 1, 7); P(hair, 12, 3, 1, 7); P(hair, 4, 6, 1, 3); P(hair, 11, 6, 1, 3); }
      hatTop();
    } else {
      P(skinD, 7, 8, 2, 1);
      P(hair, 3, 1, 10, 7); P(hairHi, 5, 2, 3, 1); P(dk(hair, 0.8), 4, 7, 8, 1);
      if (long) { P(hair, 3, 1, 10, 10); P(dk(hair, 0.8), 4, 9, 8, 1); }
      hatTop();
    }
  } else {
    // right-facing
    if (dress) {
      P(shirt, 4, 11, 8, 3); P(dk(shirt), 4, 13, 8, 1);
      P(skin, 6, 14, 2, 1); P(skin, 8, 14, 2, 1);
      P(shoe, 6, 15, 2, 1); P(shoe, 8, 15, 2, 1);
    } else if (step === 0) { P(pants, 6, 12, 4, 2); P(shoe, 6, 14, 2, 2); P(shoe, 8, 14, 2, 2); }
    else if (step === 1) { P(pants, 5, 12, 6, 2); P(shoe, 4, 14, 3, 2); P(shoe, 9, 14, 3, 2); }
    else { P(pants, 6, 12, 4, 2); P(shoe, 7, 14, 2, 2); P(shoe, 6, 15, 4, 1); }
    P(shirt, 5, 8, 6, 4);
    P(dk(shirt, 0.82), 6, 9, 3, 3);
    P(skin, 8, 11, 1, 1);
    P(dk(shirt), 5, 11, 6, 1);
    P(skinD, 7, 8, 2, 1);
    P(skin, 4, 2, 8, 6);
    if (!o.hat) {
      P(hair, 4, 1, 8, 3); P(hair, 3, 2, 4, 5); P(hair, 4, 3, 3, 4); P(hairHi, 6, 1, 3, 1);
    } else { P(hair, 4, 3, 4, 4); }
    P(skinD, 7, 5, 1, 2);
    P(eye, 10, 5, 1, 2);
    P(skinD, 12, 6, 1, 1);
    P(blush, 10, 7, 1, 1);
    P(mouth, 11, 7, 1, 1);
    if (o.beard) P(o.beard, 8, 7, 4, 2);
    if (long) P(hair, 3, 3, 4, 7);
    hatTop();
  }
}

// The two player looks
const LOOKS = {
  boy: { hair: 0x4a2f22, shirt: 0x3f8f9a, pants: 0x4a4e69 },
  girl: { hair: 0x7a3b2e, shirt: 0xf2a65a, long: true, dress: true },
};

function drawKidSheet(c, o) {
  const dirs = ['down', 'up', 'right', 'left'];
  dirs.forEach((d, di) => {
    for (let n = 0; n < 3; n++) {
      const ox = (di * 3 + n) * 16;
      person(c, ox, d, n, o);
      selout(c, ox, 0, 16, 16);
    }
  });
}

// ---------- Bicycle (rider on bike), 20x18 frames: down0 down1 up0 up1 right0 right1 left0 left1 ----------
function wheelSide(c, ox, cx, cy, f) {
  const pat = ['..XXX..', '.X...X.', 'X.....X', 'X.....X', 'X.....X', '.X...X.', '..XXX..'];
  pat.forEach((row, y) => [...row].forEach((chr, x) => { if (chr === 'X') R(c, 0x2b2b3a, ox + cx - 3 + x, cy - 3 + y, 1, 1); }));
  const sp = 0xc9ced8;
  if (f === 0) { R(c, sp, ox + cx - 2, cy, 5, 1); R(c, sp, ox + cx, cy - 2, 1, 5); }
  else for (const [dx, dy] of [[-2, -2], [-1, -1], [1, 1], [2, 2], [2, -2], [1, -1], [-1, 1], [-2, 2]]) R(c, sp, ox + cx + dx, cy + dy, 1, 1);
  R(c, 0xf2c14e, ox + cx, cy, 1, 1);
}

function bikeFrame(c, ox, dir, f, o) {
  const skin = 0xf1c9a0, hair = o.hair, shirt = o.shirt, pants = o.pants ?? 0x4a4e69, shoe = 0x2b2b3a;
  const frameC = 0xd9484f, frameD = 0x9d3039;
  const P = (col, x, y, w, h) => R(c, col, ox + x, y, w, h);
  RA(c, 'rgba(0,0,0,0.18)', ox + 2, 17, 16, 1);

  if (dir === 'left') {
    c.save(); c.translate(2 * ox + 20, 0); c.scale(-1, 1);
    bikeFrame(c, ox, 'right', f, o);
    c.restore();
    return;
  }

  if (dir === 'right') {
    wheelSide(c, ox, 5, 14, f); wheelSide(c, ox, 15, 14, f);
    P(frameC, 5, 14, 5, 1); P(frameC, 9, 9, 1, 6); P(frameC, 9, 9, 6, 1);
    P(frameC, 10, 13, 1, 1); P(frameC, 11, 12, 1, 1); P(frameC, 12, 11, 1, 1); P(frameC, 13, 10, 1, 1);
    P(frameC, 14, 9, 1, 5); P(frameD, 9, 13, 1, 1);
    P(0x5a3a22, 13, 8, 3, 1); P(shoe, 16, 8, 1, 1); P(shoe, 8, 8, 3, 1);
    // rider
    if (o.long) P(hair, 7, 2, 3, 7);
    P(skin, 9, 1, 5, 4); P(hair, 8, 0, 6, 2); P(hair, 8, 2, 2, 3); P(lt(hair, 1.5), 10, 0, 2, 1);
    P(0x2b2b3a, 12, 3, 1, 1);
    P(shirt, 8, 5, 5, 4); P(dk(shirt, 0.82), 11, 6, 2, 2); P(dk(shirt, 0.82), 13, 7, 2, 1); P(skin, 14, 8, 1, 1);
    if (o.dress) P(shirt, 7, 9, 5, 2); else P(pants, 8, 9, 3, 2);
    if (f === 0) { P(pants, 10, 11, 2, 3); P(shoe, 10, 14, 3, 1); } else { P(pants, 8, 11, 2, 3); P(shoe, 7, 14, 3, 1); }
    selout(c, ox, 0, 20, 18);
    return;
  }

  // front / back: narrow wheel under the rider
  const back = dir === 'up';
  for (let i = 0; i < 6; i++) { P(0x2b2b3a, 9, 12 + i, 2, 1); if ((i + f) % 2) P(0x6b7280, 9 + (back ? 1 : 0), 12 + i, 1, 1); }
  P(frameC, 9, 9, 2, 3);
  P(0x5a5f6b, 4, 8, 12, 1); P(shoe, 3, 8, 2, 1); P(shoe, 15, 8, 2, 1);
  P(frameD, 9, 11, 2, 1);
  if (back) {
    P(hair, 6, 0, 8, 6); P(lt(hair, 1.5), 8, 1, 3, 1);
    if (o.long) P(hair, 6, 0, 8, 9);
  } else {
    P(skin, 7, 1, 6, 5); P(hair, 7, 0, 6, 2); P(hair, 6, 1, 1, 3); P(hair, 13, 1, 1, 3);
    P(lt(hair, 1.5), 8, 0, 3, 1);
    P(0x2b2b3a, 8, 3, 1, 2); P(0x2b2b3a, 11, 3, 1, 2);
    if (o.long) { P(hair, 6, 1, 1, 7); P(hair, 13, 1, 1, 7); }
  }
  P(shirt, 6, 6, 8, 4); P(dk(shirt), 6, 9, 8, 1);
  P(dk(shirt, 0.85), 4, 7, 2, 2); P(dk(shirt, 0.85), 14, 7, 2, 2); P(skin, 4, 9, 1, 1); P(skin, 15, 9, 1, 1);
  if (o.dress) P(shirt, 6, 10, 8, 2);
  P(pants, 6, 10, 3, 3); P(pants, 11, 10, 3, 3);
  if (f === 0) { P(shoe, 6, 13, 3, 2); P(shoe, 11, 12, 3, 1); } else { P(shoe, 6, 12, 3, 1); P(shoe, 11, 13, 3, 2); }
  selout(c, ox, 0, 20, 18);
}

function bikeSheet(scene, key, o) {
  const tex = mk(scene, key, 160, 18, (c) => {
    ['down', 'up', 'right', 'left'].forEach((d, di) => { for (let f = 0; f < 2; f++) bikeFrame(c, (di * 2 + f) * 20, d, f, o); });
  });
  ['down', 'up', 'right', 'left'].forEach((d, di) => { for (let f = 0; f < 2; f++) tex.add(`${d}${f}`, 0, (di * 2 + f) * 20, 0, 20, 18); });
}

// ---------- Pets ----------
function dog(c, f) {
  const ox = f * 16, P = (col, x, y, w, h) => R(c, col, ox + x, y, w, h);
  const fur = 0xc98b4e, furL = 0xdca468, dark = 0x8a5a2f, light = 0xeacf9f, nose = 0x2b2b3a, collar = 0xd9484f;
  RA(c, 'rgba(0,0,0,0.18)', ox + 2, 15, 12, 1);
  P(fur, 1, 5 + f, 2, 3); P(furL, 1, 5 + f, 1, 2);
  P(fur, 2, 7, 2, 1);
  P(fur, 3, 7, 8, 5); P(furL, 4, 7, 5, 1); P(light, 4, 11, 6, 1);
  P(fur, f ? 5 : 4, 12, 2, 3); P(fur, f ? 8 : 9, 12, 2, 3);
  P(dark, f ? 5 : 4, 14, 2, 1); P(dark, f ? 8 : 9, 14, 2, 1);
  P(fur, 9, 3, 6, 6); P(furL, 10, 3, 4, 1);
  P(dark, 9, 3, 2, 5);
  P(light, 13, 6, 3, 3);
  P(nose, 15, 6, 1, 1);
  P(nose, 12, 5, 1, 1);
  P(collar, 9, 8, 3, 1);
  selout(c, ox, 0, 16, 16);
}

function cat(c, f) {
  const ox = f * 16, P = (col, x, y, w, h) => R(c, col, ox + x, y, w, h);
  const fur = 0xe0a060, furL = 0xf0bd80, dark = 0xb97a3c, pink = 0xf2a0a0, nose = 0xd96a7a, white = 0xfff4e0, collar = 0x4f8fd9;
  RA(c, 'rgba(0,0,0,0.18)', ox + 2, 15, 12, 1);
  P(fur, 1, 3 + f, 2, 7); P(fur, 2, 3 + f, 2, 1); P(dark, 1, 4 + f, 1, 1); P(dark, 1, 6 + f, 1, 1);
  P(fur, 2, 9, 2, 2);
  P(fur, 3, 8, 8, 4); P(furL, 4, 8, 5, 1);
  P(dark, 5, 8, 1, 2); P(dark, 7, 8, 1, 2); P(dark, 9, 8, 1, 1);
  P(fur, f ? 5 : 4, 12, 2, 3); P(fur, f ? 8 : 9, 12, 2, 3);
  P(white, f ? 5 : 4, 14, 2, 1); P(white, f ? 8 : 9, 14, 2, 1);
  P(fur, 9, 4, 6, 5); P(furL, 10, 4, 3, 1);
  P(fur, 9, 2, 2, 2); P(fur, 13, 2, 2, 2);
  P(pink, 10, 3, 1, 1); P(pink, 13, 3, 1, 1);
  P(white, 12, 8, 3, 1);
  P(0x2b2b3a, 13, 6, 1, 1);
  P(nose, 15, 7, 1, 1);
  P(collar, 9, 9, 3, 1); P(0xf2c14e, 10, 10, 1, 1);
  selout(c, ox, 0, 16, 16);
}

function petSheet(scene, key, fn) {
  const tex = mk(scene, key, 32, 16, (c) => { fn(c, 0); fn(c, 1); });
  tex.add('f0', 0, 0, 0, 16, 16);
  tex.add('f1', 0, 16, 0, 16, 16);
}

function vignette(c) {
  const g = c.createRadialGradient(45, 80, 30, 45, 80, 100);
  g.addColorStop(0, 'rgba(20,12,40,0)');
  g.addColorStop(1, 'rgba(20,12,40,0.5)');
  c.fillStyle = g;
  c.fillRect(0, 0, 90, 160);
}

// ---------- Entry ----------
export function makeAllTextures(scene) {
  mk(scene, 'tiles', 256, 96, drawTiles);
  mk(scene, 'tree', 16, 24, drawTree);
  mk(scene, 'pine', 16, 24, drawPine);
  mk(scene, 'bush', 16, 16, drawBush);
  mk(scene, 'rock', 16, 16, drawRock);
  mk(scene, 'fence', 16, 16, drawFence);
  mk(scene, 'sign', 16, 16, drawSign);
  mk(scene, 'house', 80, 64, drawHouse);
  mk(scene, 'heart', 7, 6, drawHeart);
  mk(scene, 'smoke', 5, 5, drawSmoke);
  mk(scene, 'vignette', 90, 160, vignette, false);

  for (const look of ['boy', 'girl']) {
    const kid = mk(scene, 'kid_' + look, 192, 16, (c) => drawKidSheet(c, LOOKS[look]));
    ['down', 'up', 'right', 'left'].forEach((d, di) => {
      for (let n = 0; n < 3; n++) kid.add(`${d}${n}`, 0, (di * 3 + n) * 16, 0, 16, 16);
    });
    bikeSheet(scene, 'bike_' + look, LOOKS[look]);
  }

  const npc = (key, o) => mk(scene, key, 16, 16, (c) => { person(c, 0, 'down', 0, o); selout(c, 0, 0, 16, 16); });
  npc('npc_mira', { hair: 0x3b2a2a, shirt: 0xd9768a, long: true, dress: true, apron: true });
  npc('npc_orren', { hair: 0xd8d8d8, shirt: 0x8a9a5b, pants: 0x6a5a45, skin: 0xe8b88c, hat: 0xe0c070, beard: 0xd0d0d0 });
  npc('npc_pip', { hair: 0xd9822b, shirt: 0xf2c14e, pants: 0x3f6fb5, cap: 0xd9484f });

  petSheet(scene, 'dog', dog);
  petSheet(scene, 'cat', cat);
}

export { R, RA, dk, lt, mk, selout, person };
