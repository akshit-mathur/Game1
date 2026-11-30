import { rng } from './art.js';

export const TS = 16;
export const W = 32;
export const H = 40;

// Tile ids: 0 grass, 1 tufts, 2 path, 3 sand, 4 water, 5 water B, 6/7 flowers, 8 soil
export function buildWorld() {
  const r = rng(11);
  const grid = (v) => Array.from({ length: H }, () => Array(W).fill(v));
  const ground = grid(0);
  const solid = grid(false);
  const props = []; // { type, tx, ty }
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  // Grass with a little variety
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = r();
      ground[y][x] = v < 0.14 ? 1 : v < 0.17 ? 6 : v < 0.2 ? 7 : 0;
    }
  }

  // Coast: wavy sand then sea along the bottom
  for (let x = 0; x < W; x++) {
    const shore = 33 + Math.round(Math.sin(x * 0.45) + Math.sin(x * 0.17));
    for (let y = shore; y < H; y++) {
      if (y < shore + 2) ground[y][x] = 3;
      else { ground[y][x] = 4; solid[y][x] = true; }
    }
  }

  // Pond with sandy rim
  for (let y = 15; y < 28; y++) {
    for (let x = 16; x < 29; x++) {
      const dx = (x - 22) / 3.6, dy = (y - 21) / 2.6, d = dx * dx + dy * dy;
      if (d < 1) { ground[y][x] = 4; solid[y][x] = true; }
      else if (d < 1.7) ground[y][x] = 3;
    }
  }

  // Paths
  const path = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y) && ground[y][x] !== 4) ground[y][x] = 2;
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
  for (let y = 20; y <= 24; y++) for (let x = 6; x <= 11; x++) ground[y][x] = 8;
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
      if (inb(x + dx, y + dy) && ground[y + dy][x + dx] === 2) return true;
    }
    return false;
  };
  const grassy = (x, y) => [0, 1, 6, 7].includes(ground[y][x]) && !solid[y][x];
  const tree = (x, y) => { props.push({ type: 'tree', tx: x, ty: y }); solid[y][x] = true; };
  for (let y = 0; y < 31; y++) {
    for (let x = 0; x < W; x++) {
      if (!grassy(x, y) || blocked(x, y)) continue;
      const border = y < 3 ? 0.7 : (x < 2 || x > 29) ? 0.65 : 0;
      if (r() < (border || 0.04)) tree(x, y);
    }
  }

  return { ground, solid, props, houses, spawn: { tx: 16, ty: 17 } };
}
