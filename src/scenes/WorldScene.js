import { TS, W, H, buildWorld } from '../world.js';
import { ZOOM, input, state, bus } from '../state.js';

const SPEED = 64; // world pixels per second
// Snap to 1/ZOOM of a world pixel: always a whole canvas pixel on screen, but smoother than whole world pixels.
const q = (v) => Math.round(v * ZOOM) / ZOOM;

const NPCS = [
  {
    key: 'npc_mira', tx: 6, ty: 12, name: 'Mira', id: 'mira',
    lines: [
      "So... you're really going, {name}.",
      "Take your father's old bike. It still rides well, and the coast road is long.",
      "Eat something proper. And come home when you can.",
    ],
    linesAfter: [
      'Careful on that road, {name}.',
      '...And write to me. Even a short note.',
    ],
  },
  {
    key: 'npc_orren', tx: 14, ty: 21, name: 'Orren', id: 'orren',
    lines: [
      'Morning! These soil rows will not plant themselves.',
      'Your father and I argued over this fence line for hours, you know.',
      '...Good days, those.',
    ],
  },
  {
    key: 'npc_pip', tx: 18, ty: 16, name: 'Pip', id: 'pip',
    lines: [
      'Are you really leaving? Can I come?',
      '...No? Okay. I will practise being brave while you are gone.',
      'I am going to copy everything you do!',
    ],
  },
];

export default class WorldScene extends Phaser.Scene {
  constructor() { super('World'); }

  create(data) {
    this.petKind = (data && data.pet) || state.pet || 'dog';
    const w = (this.w = buildWorld());

    // Ground
    const map = this.make.tilemap({ data: w.ground, tileWidth: TS, tileHeight: TS });
    const tileset = map.addTilesetImage('tiles', 'tiles', TS, TS, 0, 0);
    this.layer = map.createLayer(0, tileset, 0, 0);
    this.time.addEvent({
      delay: 650, loop: true,
      callback: () => {
        // Water tiles come in two animation frames: 32-47 (A) and 48-63 (B)
        this.layer.forEachTile((t) => {
          if (t.index >= 32 && t.index < 48) t.index += 16;
          else if (t.index >= 48 && t.index < 64) t.index -= 16;
        });
      },
    });

    // Props, depth-sorted by their base line
    for (const p of w.props) {
      if (p.type === 'tree') this.add.image((p.tx + 0.5) * TS, (p.ty + 1) * TS, p.variant || 'tree').setOrigin(0.5, 1).setDepth((p.ty + 1) * TS);
      if (p.type === 'bush' || p.type === 'rock') this.add.image(p.tx * TS, (p.ty + 1) * TS, p.type).setOrigin(0, 1).setDepth((p.ty + 1) * TS);
      if (p.type === 'fence') this.add.image(p.tx * TS, (p.ty + 1) * TS, 'fence').setOrigin(0, 1).setDepth((p.ty + 1) * TS);
      if (p.type === 'sign') this.add.image(p.tx * TS, (p.ty + 1) * TS, 'sign').setOrigin(0, 1).setDepth((p.ty + 1) * TS);
      if (p.type === 'house') {
        this.add.image(p.tx * TS, (p.ty + 4) * TS, 'house').setOrigin(0, 1).setDepth((p.ty + 4) * TS);
        this.chimneySmoke(p.tx * TS + 60, p.ty * TS + 2, (p.ty + 4) * TS + 1);
      }
    }

    // Interactables
    this.interactables = [];
    this.npcs = [];
    for (const n of NPCS) {
      const s = this.add.image((n.tx + 0.5) * TS, (n.ty + 1) * TS, n.key).setOrigin(0.5, 1);
      s.setDepth(s.y);
      const baseY = s.y;
      this.time.addEvent({ delay: 650 + Math.random() * 500, loop: true, callback: () => { s.y = s.y === baseY ? baseY - 1 : baseY; } });
      this.npcs.push(s);
      this.interactables.push({ kind: 'talk', x: s.x, y: s.y, label: 'Talk', name: n.name, npc: n });
    }
    this.interactables.push({
      kind: 'talk', x: 17.5 * TS, y: 30 * TS, label: 'Read', name: 'Signpost',
      npc: { id: 'sign', lines: ['Harbour Town  →', 'Fresh fish and fresher gossip. (Coming soon!)'] },
    });

    // Player
    this.player = this.add.sprite((w.spawn.tx + 0.5) * TS, (w.spawn.ty + 1) * TS, 'kid_' + state.look, 'down0').setOrigin(0.5, 1);
    this.pp = { x: this.player.x, y: this.player.y }; // exact position; the sprite is drawn on whole pixels
    this.facing = 'down';
    this.walkT = 0;

    // Pet
    this.pet = this.add.sprite(this.player.x - 14, this.player.y, this.petKind, 'f0').setOrigin(0.5, 1);
    this.petBase = { x: this.pet.x, y: this.pet.y };
    this.petStuck = 0;
    this.petTail = 0;
    this.petHop = 0;
    this.interactables.push({ kind: 'pet', label: 'Pet', dynamic: true });

    // Camera
    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    cam.setBounds(0, 0, W * TS, H * TS);
    cam.startFollow(this.player, true, 1, 1);
    cam.setRoundPixels(false);
    cam.setBackgroundColor(0x4fa8da);

    // Keyboard (handy for testing on a computer)
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,F');

    // Actions from the UI scene
    this.onA = () => this.actionA();
    this.onB = () => this.actionB();
    this.onBike = () => this.toggleBike();
    this.onDlgEnd = (id) => this.dialogueEnded(id);
    bus.on('actionA', this.onA);
    bus.on('actionB', this.onB);
    bus.on('actionBike', this.onBike);
    bus.on('dialogue-end', this.onDlgEnd);
    this.events.once('shutdown', () => {
      bus.off('actionA', this.onA); bus.off('actionB', this.onB);
      bus.off('actionBike', this.onBike); bus.off('dialogue-end', this.onDlgEnd);
    });
    this.input.keyboard.on('keydown-E', () => this.actionA());
    this.input.keyboard.on('keydown-SPACE', () => this.actionA());
    this.input.keyboard.on('keydown-F', () => this.actionB());

    this.lastHint = null;
    this.scene.launch('UI');
  }

  // Little puffs of smoke rising from a chimney
  chimneySmoke(x, y, depth) {
    this.time.addEvent({
      delay: 1500, loop: true, startAt: Math.random() * 1000,
      callback: () => {
        const puff = this.add.image(x, y, 'smoke').setDepth(depth).setAlpha(0.8);
        this.tweens.add({
          targets: puff, y: y - 18, x: x + 3 + Math.random() * 4, alpha: 0, scale: 1.8,
          duration: 2600, ease: 'Sine.out', onComplete: () => puff.destroy(),
        });
      },
    });
  }

  // ----- collision -----
  solidAt(px, py) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
    return this.w.solid[ty][tx];
  }

  blocked(x, y, half = 4) {
    if (this.solidAt(x - half, y - 3) || this.solidAt(x + half, y - 3) ||
        this.solidAt(x - half, y - 0.01) || this.solidAt(x + half, y - 0.01)) return true;
    for (const n of this.npcs) {
      if (Math.hypot(n.x - x, n.y - y) < 9) return true;
    }
    return false;
  }

  // ----- interaction -----
  nearest() {
    const p = this.player;
    let best = null, bestD = 26;
    for (const it of this.interactables) {
      const ix = it.dynamic ? this.petBase.x : it.x;
      const iy = it.dynamic ? this.petBase.y : it.y;
      // The pet is always close by, so people and signs take priority over it.
      const d = Math.hypot(ix - p.x, iy - p.y) + (it.dynamic ? 12 : 0);
      if (d < bestD) { bestD = d; best = it; }
    }
    return best;
  }

  actionA() {
    if (state.dialogOpen || !this.scene.isActive()) return;
    const t = this.nearest();
    if (!t) return;
    if (t.kind === 'talk') {
      const n = t.npc;
      const lines = n.id === 'mira' && state.hasBike && n.linesAfter ? n.linesAfter : n.lines;
      state.riding = false; // hop off to chat
      bus.emit('dialogue', { name: t.name, lines, id: n.id });
    } else if (t.kind === 'pet') {
      this.hearts(2);
    }
  }

  actionB() {
    if (state.dialogOpen || !this.scene.isActive()) return;
    const d = Math.hypot(this.petBase.x - this.player.x, this.petBase.y - this.player.y);
    if (d > 60) { bus.emit('toast', 'Your friend is too far away.'); return; }
    this.hearts(3);
    this.petHop = 1;
    bus.emit('toast', this.petKind === 'dog' ? 'Munch munch! Woof!' : 'Nom nom. Purr...');
  }

  toggleBike() {
    if (state.dialogOpen || !state.hasBike) return;
    state.riding = !state.riding;
  }

  dialogueEnded(id) {
    if (id === 'mira' && !state.hasBike) {
      state.hasBike = true;
      bus.emit('toast', "Mira gave you Dad's old bike!");
    }
  }

  setPlayerFrame(moving) {
    const p = this.player;
    const key = (state.riding ? 'bike_' : 'kid_') + state.look;
    const n = state.riding
      ? (moving ? Math.floor(this.walkT / 90) % 2 : 0)
      : (moving ? [1, 0, 2, 0][Math.floor(this.walkT / 130) % 4] : 0);
    const frame = this.facing + n;
    if (p.texture.key !== key) p.setTexture(key, frame); else p.setFrame(frame);
  }

  hearts(n) {
    for (let i = 0; i < n; i++) {
      const h = this.add.image(this.petBase.x - 4 + Math.random() * 10, this.petBase.y - 16, 'heart').setDepth(99999);
      this.tweens.add({
        targets: h, y: h.y - 14 - Math.random() * 6, x: h.x + (Math.random() * 8 - 4), alpha: 0,
        duration: 900, delay: i * 140, ease: 'Sine.out', onComplete: () => h.destroy(),
      });
    }
    this.petHop = 1;
  }

  // ----- update loop -----
  update(time, delta) {
    delta = Math.min(delta, 50); // ignore frame-time spikes
    const dt = delta / 1000;
    let vx = input.x, vy = input.y;
    const k = this.keys;
    if (k.LEFT.isDown || k.A.isDown) vx -= 1;
    if (k.RIGHT.isDown || k.D.isDown) vx += 1;
    if (k.UP.isDown || k.W.isDown) vy -= 1;
    if (k.DOWN.isDown || k.S.isDown) vy += 1;
    if (state.dialogOpen) { vx = 0; vy = 0; }
    const len = Math.hypot(vx, vy);
    if (len > 1) { vx /= len; vy /= len; }
    const moving = len > 0.18;

    const p = this.player;
    if (moving) {
      const pp = this.pp;
      const speed = state.riding ? SPEED * 2 : SPEED;
      const nx = pp.x + vx * speed * dt;
      if (!this.blocked(nx, pp.y)) pp.x = nx;
      const ny = pp.y + vy * speed * dt;
      if (!this.blocked(pp.x, ny)) pp.y = ny;
      this.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : (vy > 0 ? 'down' : 'up');
      this.walkT += delta;
    } else {
      this.walkT = 0;
    }
    this.setPlayerFrame(moving);
    p.setPosition(q(this.pp.x), q(this.pp.y));
    p.setDepth(p.y);

    this.updatePet(delta, moving);

    const t = this.nearest();
    const hint = state.dialogOpen ? '' : (t ? t.label : '');
    if (hint !== this.lastHint) { this.lastHint = hint; bus.emit('hint', hint); }
  }

  updatePet(delta, playerMoving) {
    const dt = delta / 1000;
    const pet = this.pet, b = this.petBase, p = this.player;
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
    let moving = false;

    if (d > 20) {
      const sp = Math.min(state.riding ? 150 : 80, 34 + (d - 20) * 3.5);
      const nx = b.x + (dx / d) * sp * dt;
      const ny = b.y + (dy / d) * sp * dt;
      let moved = false;
      if (!this.solidAt(nx - 3, b.y - 1) && !this.solidAt(nx + 3, b.y - 1)) { b.x = nx; moved = true; }
      if (!this.solidAt(b.x - 3, ny - 1) && !this.solidAt(b.x + 3, ny - 1)) { b.y = ny; moved = true; }
      moving = moved;
      this.petStuck = moved ? 0 : this.petStuck + delta;
      if (dx > 1) pet.setFlipX(false); else if (dx < -1) pet.setFlipX(true);
      if (this.petStuck > 900 || d > (state.riding ? 150 : 100)) {
        b.x = p.x - 6; b.y = p.y; this.petStuck = 0;
      }
    } else {
      this.petStuck = 0;
    }

    this.petTail += delta;
    const wag = moving ? 120 : 280;
    pet.setFrame('f' + (Math.floor(this.petTail / wag) % 2));

    let hop = 0;
    if (this.petHop > 0) {
      this.petHop = Math.max(0, this.petHop - dt * 2.2);
      hop = Math.abs(Math.sin(this.petHop * Math.PI * 2)) * 5;
    }
    const bob = moving ? Math.abs(Math.sin(this.petTail * 0.02)) * 1.5 : 0;
    pet.x = q(b.x);
    pet.y = q(b.y - bob - hop);
    pet.setDepth(q(b.y));
  }
}
