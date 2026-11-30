import { rng, TILE } from './art.js';

export const TS = 16;
export const W = 32;
export const H = 40;

// Builds the hometown map. `kind` describes what each cell is; `ground` holds the final tile indices
// (autotiled edges for path, water and sand are chosen from the neighbours).
export function buildWorld() {
  const r = rng(11);
  const grid = (v) => Array.from({ length: H }, () => Array(W).fill(v));
  const kind = grid('grass');
  const deco = grid(0);
  const solid = grid(false);
  const props = []; // { type, tx, ty, variant? }
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  // Grass with a little variety
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = r();
      deco[y][x] = v < 0.5 ? TILE.grass[0]
        : v < 0.65 ? TILE.grass[1]
        : v < 0.77 ? TILE.grass[2]
        : v < 0.80 ? TILE.decor[0]
        : v < 0.83 ? TILE.decor[1]
        : v < 0.855 ? TILE.decor[2]
        : v < 0.88 ? TILE.decor[3]
        : v < 0.9 ? TILE.decor[4]
        : TILE.grass[0];
    }
  }

  // Coast: wavy sand then sea along the bottom
  for (let x = 0; x < W; x++) {
    const shore = 33 + Math.round(Math.sin(x * 0.45) + Math.sin(x * 0.17));
    for (let y = shore; y < H; y++) {
      if (y < shore + 2) kind[y][x] = 'sand';
      else { kind[y][x] = 'water'; solid[y][x] = true; }
    }
  }

  // Pond with sandy rim
  for (let y = 15; y < 28; y++) {
    for (let x = 16; x < 29; x++) {
      const dx = (x - 22) / 3.6, dy = (y - 21) / 2.6, d = dx * dx + dy * dy;
      if (d < 1) { kind[y][x] = 'water'; solid[y][x] = true; }
      else if (d < 1.7) kind[y][x] = 'sand';
    }
  }

  // Paths
  const path = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y) && kind[y][x] !== 'water') kind[y][x] = 'path';
  };
  path(15, 5, 16, 33);   // main road to the harbour
  path(7, 14, 24, 15);   // east-west lane
  path(7, 12, 8, 13);    // home door
  path(23, 12, 24, 13);  // Orren's door
  path(9, 16, 10, 19);   // farm gate

  // Houses (5x4 tiles each)
  const houses = [{ tx: 5, ty: 8, name: 'home' }, { tx: 21, ty: 8, name: 'orren' }];
  for (const h of houses) {
    props.push({ type: 'house', tx: h.tx, ty: h.ty });
    for (let y = h.ty; y < h.ty + 4; y++) for (let x = h.tx; x < h.tx + 5; x++) solid[y][x] = true;
  }

  // Farm plot: soil + fence with a gate
  for (let y = 20; y <= 24; y++) for (let x = 6; x <= 11; x++) kind[y][x] = 'soil';
  const fence = (x, y) => { props.push({ type: 'fence', tx: x, ty: y }); solid[y][x] = true; };
  for (let x = 4; x <= 13; x++) { if (x !== 9 && x !== 10) fence(x, 18); fence(x, 26); }
  for (let y = 19; y <= 25; y++) { fence(4, y); fence(13, y); }

  // Signpost to the harbour
  props.push({ type: 'sign', tx: 17, ty: 29 });
  solid[29][17] = true;

  // Trees: dense border + a few scattered ones, kept away from paths, houses, farm, pond
  const blocked = (x, y) => {
    if (x >= 3 && x <= 14 && y >= 17 && y <= 27) return true;
    if (x >= 4 && x <= 10 && y >= 7 && y <= 12) return true;
    if (x >= 20 && x <= 26 && y >= 7 && y <= 12) return true;
    if (x >= 15 && x <= 30 && y >= 14 && y <= 28) return true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (inb(x + dx, y + dy) && kind[y + dy][x + dx] === 'path') return true;
    }
    return false;
  };
  const grassy = (x, y) => kind[y][x] === 'grass' && !solid[y][x];
  const place = (type, x, y, variant) => { props.push({ type, tx: x, ty: y, variant }); solid[y][x] = true; };
  for (let y = 0; y < 31; y++) {
    for (let x = 0; x < W; x++) {
      if (!grassy(x, y) || blocked(x, y)) continue;
      const border = y < 3 ? 0.7 : (x < 2 || x > 29) ? 0.65 : 0;
      const roll = r();
      if (roll < (border || 0.04)) place('tree', x, y, r() < 0.35 ? 'pine' : 'tree');
      else if (roll < (border || 0.04) + 0.012) place('bush', x, y);
      else if (roll < (border || 0.04) + 0.02) place('rock', x, y);
    }
  }

  // Final tile indices (autotile masks: N=1, E=2, S=4, W=8)
  const dirs = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
  const maskWhere = (x, y, test) => dirs.reduce((m, [dx, dy, bit]) => (test(inb(x + dx, y + dy) ? kind[y + dy][x + dx] : null) ? m | bit : m), 0);
  const ground = grid(0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = kind[y][x];
      if (k === 'grass') ground[y][x] = deco[y][x];
      else if (k === 'soil') ground[y][x] = TILE.soil;
      else if (k === 'path') ground[y][x] = TILE.path(maskWhere(x, y, (n) => n !== null && n !== 'path'));
      else if (k === 'water') ground[y][x] = TILE.waterA(maskWhere(x, y, (n) => n !== null && n !== 'water'));
      else if (k === 'sand') ground[y][x] = TILE.sand(maskWhere(x, y, (n) => n === 'water'));
    }
  }

  return { ground, kind, solid, props, houses, spawn: { tx: 16, ty: 17 } };
}
