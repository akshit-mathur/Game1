// Extra art for the v1 slice: harbour props, interior props, crops and the rest of the cast.
import { R, RA, dk, lt, mk, selout, person } from './art.js';

function plank(c) {
  R(c, 0xc99266, 0, 0, 16, 16);
  for (const y of [0, 5, 10]) { R(c, 0x9c6b42, 0, y + 4, 16, 1); R(c, 0xdcaa7a, 0, y, 16, 1); }
  R(c, 0x7f5532, 1, 2, 1, 1); R(c, 0x7f5532, 14, 7, 1, 1); R(c, 0x7f5532, 3, 12, 1, 1);
}

function stall(c) {
  RA(c, 'rgba(0,0,0,0.18)', 1, 26, 30, 2);
  R(c, 0xa8744a, 2, 10, 2, 17); R(c, 0xa8744a, 28, 10, 2, 17);
  R(c, 0xc99266, 2, 18, 28, 8); R(c, 0x9c6b42, 2, 25, 28, 1); R(c, 0xdcaa7a, 2, 18, 28, 1);
  // fish on the counter
  for (const x of [6, 13, 20]) { R(c, 0x9fb7c9, x, 16, 5, 2); R(c, 0xdbe6ee, x + 1, 16, 3, 1); R(c, 0x6f8aa0, x + 4, 15, 1, 1); R(c, 0x6f8aa0, x + 4, 18, 1, 1); }
  // striped awning
  for (let i = 0; i < 8; i++) R(c, i % 2 ? 0xfff4e0 : 0xd9484f, i * 4, 2, 4, 8);
  R(c, 0xa83a40, 0, 9, 32, 1);
  for (let i = 0; i < 8; i++) R(c, i % 2 ? 0xfff4e0 : 0xd9484f, i * 4, 10, 4, 2);
  selout(c, 0, 0, 32, 28);
}

function boat(c) {
  RA(c, 'rgba(0,0,0,0.15)', 2, 26, 44, 2);
  R(c, 0x8a5a2f, 4, 10, 40, 10); R(c, 0xa8744a, 6, 8, 36, 3); R(c, 0x6b4423, 6, 19, 36, 3);
  R(c, 0xdcaa7a, 8, 8, 32, 1);
  R(c, 0xfff4e0, 12, 12, 2, 2); R(c, 0xfff4e0, 22, 12, 2, 2); R(c, 0xfff4e0, 32, 12, 2, 2);
  R(c, 0x6b4423, 23, 0, 2, 9); R(c, 0xfff4e0, 25, 1, 8, 6); R(c, 0xd9484f, 25, 1, 8, 1);
  selout(c, 0, 0, 48, 28);
}

function crate(c) {
  RA(c, 'rgba(0,0,0,0.16)', 1, 15, 14, 1);
  R(c, 0xb98450, 2, 4, 12, 11); R(c, 0xdcaa7a, 2, 4, 12, 1); R(c, 0x8a5a2f, 2, 14, 12, 1);
  R(c, 0x8a5a2f, 2, 4, 1, 11); R(c, 0x8a5a2f, 13, 4, 1, 11); R(c, 0x9c6b42, 7, 4, 2, 11); R(c, 0x9c6b42, 2, 9, 12, 1);
  selout(c, 0, 0, 16, 16);
}

function barrel(c) {
  RA(c, 'rgba(0,0,0,0.16)', 2, 15, 12, 1);
  R(c, 0xa8744a, 3, 3, 10, 12); R(c, 0xc99266, 4, 3, 3, 12); R(c, 0x7f5532, 11, 3, 2, 12);
  R(c, 0x5a5f73, 3, 5, 10, 1); R(c, 0x5a5f73, 3, 12, 10, 1);
  R(c, 0xdcaa7a, 4, 2, 8, 1);
  selout(c, 0, 0, 16, 16);
}

function bed(c) {
  RA(c, 'rgba(0,0,0,0.18)', 1, 30, 14, 2);
  R(c, 0x8a5a2f, 1, 2, 14, 28); R(c, 0xa8744a, 1, 2, 14, 3);
  R(c, 0xfff4e0, 3, 5, 10, 6); R(c, 0xe8dcc4, 3, 10, 10, 1);
  R(c, 0x5b8fc9, 2, 11, 12, 18); R(c, 0x7aa7dc, 2, 11, 12, 2); R(c, 0x4a78ad, 2, 27, 12, 2);
  for (const y of [15, 19, 23]) R(c, 0x4a78ad, 4, y, 8, 1);
  selout(c, 0, 0, 16, 32);
}

function table(c) {
  RA(c, 'rgba(0,0,0,0.16)', 1, 30, 30, 2);
  R(c, 0xa8744a, 2, 8, 28, 12); R(c, 0xc99266, 2, 8, 28, 2); R(c, 0x7f5532, 2, 19, 28, 1);
  R(c, 0x7f5532, 4, 20, 3, 10); R(c, 0x7f5532, 25, 20, 3, 10);
  R(c, 0xfff4e0, 12, 5, 5, 4); R(c, 0xd9484f, 22, 5, 3, 4); R(c, 0x4f9a3f, 23, 3, 1, 2);
  selout(c, 0, 0, 32, 32);
}

function crop(c, stage) {
  RA(c, 'rgba(0,0,0,0.12)', 3, 14, 10, 1);
  if (stage === 0) {
    R(c, 0x6b4a2e, 4, 11, 8, 3); R(c, 0x8a5f3a, 5, 11, 6, 1);
    R(c, 0xe0c070, 6, 10, 1, 1); R(c, 0xe0c070, 9, 10, 1, 1);
  } else if (stage === 1) {
    R(c, 0x6b4a2e, 4, 12, 8, 2);
    R(c, 0x4f9a3f, 7, 7, 2, 6); R(c, 0x74c673, 5, 6, 3, 2); R(c, 0x74c673, 8, 5, 3, 2); R(c, 0x35803f, 7, 11, 2, 1);
  } else {
    R(c, 0x4f9a3f, 4, 3, 2, 6); R(c, 0x74c673, 7, 1, 2, 8); R(c, 0x4f9a3f, 10, 3, 2, 6);
    R(c, 0xf3eefa, 5, 8, 6, 5); R(c, 0xc58ad6, 5, 8, 6, 2); R(c, 0xdcdbe6, 6, 12, 4, 1); R(c, 0xa56ab8, 5, 8, 1, 2);
    R(c, 0xe0c070, 7, 13, 2, 1);
  }
  selout(c, 0, 0, 16, 16);
}

function parcel(c) {
  R(c, 0xc99266, 2, 4, 12, 9); R(c, 0xdcaa7a, 2, 4, 12, 1); R(c, 0x9c6b42, 2, 12, 12, 1);
  R(c, 0xd9484f, 7, 4, 2, 9); R(c, 0xd9484f, 2, 8, 12, 1);
  selout(c, 0, 0, 16, 16);
}

export function makeExtraTextures(scene) {
  mk(scene, 'plank', 16, 16, plank);
  mk(scene, 'stall', 32, 28, stall);
  mk(scene, 'boat', 48, 28, boat);
  mk(scene, 'crate', 16, 16, crate);
  mk(scene, 'barrel', 16, 16, barrel);
  mk(scene, 'bed', 16, 32, bed);
  mk(scene, 'table', 32, 32, table);
  mk(scene, 'crop0', 16, 16, (c) => crop(c, 0));
  mk(scene, 'crop1', 16, 16, (c) => crop(c, 1));
  mk(scene, 'crop2', 16, 16, (c) => crop(c, 2));
  mk(scene, 'parcel', 16, 16, parcel);
  const npc = (key, o) => mk(scene, key, 16, 16, (c) => { person(c, 0, 'down', 0, o); selout(c, 0, 0, 16, 16); });
  npc('npc_juno', { hair: 0x2f2a3a, shirt: 0x7aa86a, pants: 0x8a6a45, skin: 0xe0b08a, cap: 0xf2d27a });
  npc('npc_salma', { hair: 0x5a2f22, shirt: 0xe8885f, long: true, dress: true, apron: true, skin: 0xd9a77c });
  npc('npc_tobin', { hair: 0x2b2b3a, shirt: 0xd9484f, pants: 0x3a3f5c, skin: 0xe8c39c, cap: 0x2f6fb5 });
  npc('npc_rue', { hair: 0x9a9aa8, shirt: 0x2f3a5c, pants: 0x23283c, skin: 0xc99266, hat: 0x2f3a5c, beard: 0x9a9aa8 });
  npc('npc_sage_f', { hair: 0x4a2a52, shirt: 0xa77bd1, long: true, skin: 0xf1c9a0 });
  npc('npc_sage_m', { hair: 0x2a4a52, shirt: 0x5ab0a8, pants: 0x3a4a6a, skin: 0xf1c9a0 });
}
