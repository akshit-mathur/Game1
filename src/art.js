// All pixel art is generated in code, so the prototype has no external image files
// and no copyright worries. Later we can swap in hand-made or AI-made sprite sheets.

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
const dk = (col, f = 0.78) => {
  const r = Math.floor(((col >> 16) & 255) * f);
  const g = Math.floor(((col >> 8) & 255) * f);
  const b = Math.floor((col & 255) * f);
  return (r << 16) | (g << 8) | b;
};

function mk(scene, key, w, h, draw) {
  const tex = scene.textures.createCanvas(key, w, h);
  const c = tex.getContext();
  c.imageSmoothingEnabled = false;
  draw(c);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return tex;
}

// ---------- Tiles ----------
// 0 grass, 1 grass tufts, 2 path, 3 sand, 4 water A, 5 water B, 6 pink flowers, 7 yellow flowers, 8 soil
function grass(c, ox, seed, tufts) {
  R(c, 0x7cc062, ox, 0, 16, 16);
  const r = rng(seed);
  for (let i = 0; i < 9; i++) R(c, 0x6cb254, ox + ((r() * 15) | 0), (r() * 15) | 0, 1, 1);
  if (tufts) {
    for (let i = 0; i < 3; i++) {
      const x = ox + 2 + ((r() * 11) | 0);
      const y = 3 + ((r() * 9) | 0);
      R(c, 0x95d676, x, y, 1, 2);
      R(c, 0x95d676, x + 1, y + 1, 1, 1);
    }
  }
}

function drawTiles(c) {
  grass(c, 0, 1, false);
  grass(c, 16, 2, true);
  // path
  R(c, 0xe0c08f, 32, 0, 16, 16);
  let r = rng(3);
  for (let i = 0; i < 10; i++) R(c, 0xcfa977, 32 + ((r() * 15) | 0), (r() * 15) | 0, 1, 1);
  for (let i = 0; i < 5; i++) R(c, 0xeed3a6, 32 + ((r() * 15) | 0), (r() * 15) | 0, 2, 1);
  // sand
  R(c, 0xf2e2ab, 48, 0, 16, 16);
  r = rng(4);
  for (let i = 0; i < 10; i++) R(c, 0xe3cf92, 48 + ((r() * 15) | 0), (r() * 15) | 0, 1, 1);
  // water A / B
  R(c, 0x4fa8da, 64, 0, 16, 16);
  R(c, 0x7cc6ec, 66, 4, 5, 1); R(c, 0x7cc6ec, 73, 10, 5, 1);
  R(c, 0x4fa8da, 80, 0, 16, 16);
  R(c, 0x7cc6ec, 86, 4, 5, 1); R(c, 0x7cc6ec, 81, 10, 5, 1);
  // flowers
  grass(c, 96, 5, false);
  for (const [x, y] of [[3, 4], [11, 10]]) {
    R(c, 0xf48fb1, 96 + x - 1, y, 3, 1); R(c, 0xf48fb1, 96 + x, y - 1, 1, 3); R(c, 0xfff3a0, 96 + x, y, 1, 1);
  }
  grass(c, 112, 6, false);
  for (const [x, y] of [[5, 11], [12, 3]]) {
    R(c, 0xffe066, 112 + x - 1, y, 3, 1); R(c, 0xffe066, 112 + x, y - 1, 1, 3); R(c, 0xffffff, 112 + x, y, 1, 1);
  }
  // soil
  R(c, 0x9a6a45, 128, 0, 16, 16);
  for (const y of [3, 7, 11, 15]) R(c, 0x7b4f30, 128, y, 16, 1);
  r = rng(8);
  for (let i = 0; i < 6; i++) R(c, 0xb08057, 128 + ((r() * 15) | 0), (r() * 15) | 0, 1, 1);
}

// ---------- Props ----------
function drawTree(c) {
  RA(c, 'rgba(0,0,0,0.18)', 3, 21, 10, 2);
  const dark = 0x3e8e4a, mid = 0x56a85a, light = 0x7bc77a;
  R(c, mid, 5, 1, 6, 1);
  R(c, mid, 3, 2, 10, 1);
  R(c, mid, 2, 3, 12, 7);
  R(c, mid, 3, 10, 10, 2);
  R(c, dark, 3, 10, 10, 2);
  R(c, dark, 5, 12, 6, 1);
  R(c, dark, 11, 4, 3, 6);
  R(c, light, 4, 3, 3, 2);
  R(c, light, 3, 5, 2, 2);
  R(c, light, 8, 2, 2, 1);
  R(c, 0x7a5230, 7, 13, 3, 8);
  R(c, 0x5e3d22, 9, 13, 1, 8);
  R(c, 0x7a5230, 6, 20, 5, 1);
}

function drawFence(c) {
  RA(c, 'rgba(0,0,0,0.15)', 1, 15, 14, 1);
  R(c, 0xc99266, 4, 7, 8, 2);
  R(c, 0xc99266, 4, 11, 8, 2);
  R(c, 0xa8744a, 1, 5, 3, 10);
  R(c, 0xc99266, 1, 5, 3, 1);
  R(c, 0xa8744a, 12, 5, 3, 10);
  R(c, 0xc99266, 12, 5, 3, 1);
}

function drawSign(c) {
  RA(c, 'rgba(0,0,0,0.15)', 4, 15, 8, 1);
  R(c, 0x8a5a2f, 7, 8, 2, 8);
  R(c, 0x8a5a2f, 1, 1, 14, 9);
  R(c, 0xdcaa6c, 2, 2, 12, 7);
  R(c, 0x8a5a2f, 4, 4, 8, 1);
  R(c, 0x8a5a2f, 4, 6, 6, 1);
}

function drawHouse(c) {
  // chimney
  R(c, 0x9c5b4a, 56, 2, 8, 16);
  R(c, 0x6b3b30, 55, 1, 10, 3);
  // roof (trapezoid)
  for (let y = 0; y < 27; y++) {
    const inset = Math.max(0, 14 - y);
    const col = y % 4 === 3 ? 0xa84439 : 0xc9574a;
    R(c, col, inset, y, 80 - inset * 2, 1);
  }
  R(c, 0xdd7a6a, 14, 0, 52, 1);
  RA(c, 'rgba(0,0,0,0.22)', 4, 27, 72, 3);
  // walls
  R(c, 0xf5e6c8, 4, 27, 72, 37);
  for (let k = 0; k < 6; k++) R(c, 0xe3d1ad, 4 + 12 * k, 30, 1, 28);
  R(c, 0xbfa57f, 4, 58, 72, 6);
  // door
  R(c, 0x8a5a36, 32, 38, 16, 26);
  R(c, 0x9c6a42, 34, 40, 12, 24);
  R(c, 0xf2c14e, 43, 52, 2, 2);
  R(c, 0xa89a86, 30, 62, 20, 2);
  // windows
  for (const wx of [10, 56]) {
    R(c, 0x8a5a36, wx, 36, 14, 12);
    R(c, 0x9fd8f0, wx + 2, 38, 10, 8);
    R(c, 0x8a5a36, wx + 6, 38, 2, 8);
    R(c, 0x8a5a36, wx + 2, 41, 10, 1);
    R(c, 0x8a5a36, wx, 48, 14, 3);
    R(c, 0xf48fb1, wx + 2, 47, 2, 1);
    R(c, 0xffe066, wx + 6, 47, 2, 1);
    R(c, 0xf48fb1, wx + 10, 47, 2, 1);
  }
}

function drawHeart(c) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') R(c, 0xf0627f, x, y, 1, 1); }));
  R(c, 0xffb3c4, 1, 1, 1, 1);
}

// ---------- People ----------
function person(c, ox, dir, step, o = {}) {
  const skin = o.skin ?? 0xf1c9a0, hair = o.hair ?? 0x5a3a22, shirt = o.shirt ?? 0x3f8f9a;
  const pants = o.pants ?? 0x4a4e69, shoe = 0x2b2b3a, eye = 0x2b2b3a, long = !!o.long;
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

  if (dir === 'down' || dir === 'up') {
    P(pants, 5, 11, 6, 2);
    P(shoe, 5, step === 1 ? 14 : 13, 2, step === 1 ? 2 : 3);
    P(shoe, 9, step === 2 ? 14 : 13, 2, step === 2 ? 2 : 3);
    P(shirt, 4, 7, 8, 5);
    P(dk(shirt), 4, 11, 8, 1);
    P(skin, 3, 8, 1, 3);
    P(skin, 12, 8, 1, 3);
    if (dir === 'down') {
      P(skin, 4, 2, 8, 6);
      P(hair, 4, 1, 8, 2);
      P(hair, 4, 3, 3, 1);
      P(hair, 9, 3, 3, 1);
      P(eye, 6, 5, 1, 2);
      P(eye, 9, 5, 1, 2);
      if (long) { P(hair, 3, 2, 1, 7); P(hair, 12, 2, 1, 7); }
    } else {
      P(hair, 4, 1, 8, 7);
      P(skin, 6, 8, 4, 1);
      if (long) P(hair, 3, 2, 10, 8);
    }
  } else {
    // right
    P(pants, 5, 11, 6, 2);
    if (step === 0) { P(shoe, 6, 13, 2, 3); P(shoe, 8, 13, 2, 3); }
    else if (step === 1) { P(shoe, 4, 13, 2, 3); P(shoe, 10, 13, 2, 3); }
    else { P(shoe, 7, 13, 2, 3); P(shoe, 7, 14, 3, 2); }
    P(shirt, 5, 7, 6, 5);
    P(dk(shirt), 6, 8, 3, 3);
    P(skin, 4, 2, 8, 6);
    P(hair, 4, 1, 8, 3);
    P(hair, 4, 3, 3, 4);
    P(eye, 10, 5, 1, 2);
    if (long) P(hair, 3, 2, 4, 8);
  }
}

function drawKidSheet(c) {
  const dirs = ['down', 'up', 'right', 'left'];
  dirs.forEach((d, di) => {
    for (let n = 0; n < 3; n++) person(c, (di * 3 + n) * 16, d, n, {});
  });
}

// ---------- Pets ----------
function dog(c, f) {
  const ox = f * 16, P = (col, x, y, w, h) => R(c, col, ox + x, y, w, h);
  const fur = 0xc98b4e, dark = 0x8a5a2f, light = 0xe8c79a, nose = 0x2b2b3a;
  RA(c, 'rgba(0,0,0,0.18)', ox + 2, 15, 12, 1);
  P(fur, 1, 5 + f, 2, 3);
  P(fur, 2, 7, 2, 1);
  P(fur, 3, 7, 8, 5);
  P(light, 4, 11, 6, 1);
  P(fur, f ? 5 : 4, 12, 2, 3);
  P(fur, f ? 8 : 9, 12, 2, 3);
  P(fur, 9, 3, 6, 6);
  P(dark, 9, 3, 2, 5);
  P(light, 13, 6, 3, 3);
  P(nose, 15, 6, 1, 1);
  P(nose, 12, 5, 1, 1);
}

function cat(c, f) {
  const ox = f * 16, P = (col, x, y, w, h) => R(c, col, ox + x, y, w, h);
  const fur = 0xe0a060, dark = 0xb97a3c, pink = 0xf2a0a0, nose = 0xd96a7a;
  RA(c, 'rgba(0,0,0,0.18)', ox + 2, 15, 12, 1);
  P(fur, 1, 3 + f, 2, 7);
  P(fur, 2, 3 + f, 2, 1);
  P(fur, 2, 9, 2, 2);
  P(fur, 3, 8, 8, 4);
  P(dark, 5, 8, 1, 2);
  P(dark, 7, 8, 1, 2);
  P(fur, f ? 5 : 4, 12, 2, 3);
  P(fur, f ? 8 : 9, 12, 2, 3);
  P(fur, 9, 4, 6, 5);
  P(fur, 9, 2, 2, 2);
  P(fur, 13, 2, 2, 2);
  P(pink, 10, 3, 1, 1);
  P(pink, 13, 3, 1, 1);
  P(0x2b2b3a, 13, 6, 1, 1);
  P(nose, 15, 7, 1, 1);
}

function petSheet(scene, key, fn) {
  const tex = mk(scene, key, 32, 16, (c) => { fn(c, 0); fn(c, 1); });
  tex.add('f0', 0, 0, 0, 16, 16);
  tex.add('f1', 0, 16, 0, 16, 16);
}

// ---------- Entry ----------
export function makeAllTextures(scene) {
  mk(scene, 'tiles', 144, 16, drawTiles);
  mk(scene, 'tree', 16, 24, drawTree);
  mk(scene, 'fence', 16, 16, drawFence);
  mk(scene, 'sign', 16, 16, drawSign);
  mk(scene, 'house', 80, 64, drawHouse);
  mk(scene, 'heart', 7, 6, drawHeart);

  const kid = mk(scene, 'kid', 192, 16, drawKidSheet);
  ['down', 'up', 'right', 'left'].forEach((d, di) => {
    for (let n = 0; n < 3; n++) kid.add(`${d}${n}`, 0, (di * 3 + n) * 16, 0, 16, 16);
  });

  mk(scene, 'npc_mira', 16, 16, (c) => person(c, 0, 'down', 0, { hair: 0x3b2a2a, shirt: 0xd9768a, pants: 0x6b5b95, long: true }));
  mk(scene, 'npc_orren', 16, 16, (c) => person(c, 0, 'down', 0, { hair: 0xd8d8d8, shirt: 0x8a9a5b, pants: 0x6a5a45, skin: 0xe8b88c }));
  mk(scene, 'npc_pip', 16, 16, (c) => person(c, 0, 'down', 0, { hair: 0xd9822b, shirt: 0xf2c14e, pants: 0x3f6fb5 }));

  petSheet(scene, 'dog', dog);
  petSheet(scene, 'cat', cat);
}
