import { TS, buildMap } from '../world.js';
import { ZOOM, input, state, bus, absMin } from '../state.js';
import { talk, peekScene, travelScene, bedScene, surge, sleep } from '../story.js';

const SPEED = 64; // world pixels per second
// Snap to 1/ZOOM of a world pixel: always a whole canvas pixel on screen, but smoother than whole world pixels.
const q = (v) => Math.round(v * ZOOM) / ZOOM;
const GROW_MIN = 720; // a turnip ripens after 12 in-game hours

export default class WorldScene extends Phaser.Scene {
  constructor() { super('World'); }

  create(data) {
    this.petKind = state.pet || 'dog';
    const mapName = (data && data.map) || state.map || 'home';
    state.map = mapName;
    const w = (this.w = buildMap(mapName));
    this.leaving = false;
    const inRoom = mapName === 'room';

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
    const img = (key, x, y, ox, oy, depth) => this.add.image(x, y, key).setOrigin(ox, oy).setDepth(depth);
    for (const p of w.props) {
      const bx = p.tx * TS, by = (p.ty + 1) * TS;
      if (p.type === 'tree') img(p.variant || 'tree', (p.tx + 0.5) * TS, by, 0.5, 1, by);
      else if (['bush', 'rock', 'fence', 'sign', 'crate', 'barrel'].includes(p.type)) img(p.type, bx, by, 0, 1, by);
      else if (p.type === 'plank') img('plank', bx, p.ty * TS, 0, 0, 1);
      else if (p.type === 'stall') img('stall', bx, (p.ty + 2) * TS, 0, 1, (p.ty + 2) * TS);
      else if (p.type === 'boat') img('boat', bx, by, 0, 1, by);
      else if (p.type === 'bed') img('bed', bx, (p.ty + 2) * TS, 0, 1, (p.ty + 2) * TS);
      else if (p.type === 'table') img('table', bx, (p.ty + 2) * TS, 0, 1, (p.ty + 2) * TS);
      else if (p.type === 'house') {
        img('house', bx, (p.ty + 4) * TS, 0, 1, (p.ty + 4) * TS);
        this.chimneySmoke(bx + 60, p.ty * TS + 2, (p.ty + 4) * TS + 1);
      }
    }

    // Interactables
    this.interactables = [];
    this.npcs = [];
    for (const n of w.npcs) {
      const key = n.id === 'sage' ? (state.look === 'boy' ? 'npc_sage_f' : 'npc_sage_m') : 'npc_' + n.id;
      const s = this.add.image((n.tx + 0.5) * TS, (n.ty + 1) * TS, key).setOrigin(0.5, 1);
      s.setDepth(s.y);
      const baseY = s.y;
      this.time.addEvent({ delay: 650 + Math.random() * 500, loop: true, callback: () => { s.y = s.y === baseY ? baseY - 1 : baseY; } });
      this.npcs.push(s);
      this.interactables.push({ kind: 'talk', x: s.x, y: s.y, label: 'Talk', id: n.id });
    }
    for (const d of w.doors) this.interactables.push({ kind: 'door', ...d });
    for (const sg of w.signs) this.interactables.push({ kind: 'sign', ...sg });
    for (const f of w.fishSpots) this.interactables.push({ kind: 'fish', label: 'Fish', ...f });
    if (w.bed) this.interactables.push({ kind: 'bed', label: 'Bed', ...w.bed });

    // Farm plots (hometown)
    this.plotSprites = [];
    if (w.plots) {
      for (let i = 0; i < 6; i++) {
        const cx = (7 + (i % 3) * 2) * TS, cy = (21 + Math.floor(i / 3) * 2) * TS;
        const spr = this.add.image(cx, cy + 8, 'crop0').setOrigin(0.5, 1).setDepth(cy + 8).setVisible(false);
        this.plotSprites.push(spr);
        this.interactables.push({ kind: 'plot', idx: i, x: cx, y: cy, label: () => this.plotLabel(i) });
      }
    }

    // Player
    const sp = (data && data.spawn) || w.spawn;
    this.player = this.add.sprite((sp.tx + 0.5) * TS, (sp.ty + 1) * TS, 'kid_' + state.look, 'down0').setOrigin(0.5, 1);
    this.pp = { x: this.player.x, y: this.player.y }; // exact position; the sprite is drawn on whole pixels
    this.facing = inRoom ? 'up' : 'down';
    this.walkT = 0;
    if (inRoom) state.riding = false;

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
    cam.setBackgroundColor(w.bg);
    cam.setRoundPixels(false);
    if (inRoom) cam.centerOn(w.cols * TS / 2, w.rows * TS / 2 + 4);
    else { cam.setBounds(0, 0, w.cols * TS, w.rows * TS); cam.startFollow(this.player, true, 1, 1); }
    cam.fadeIn(280, 0, 0, 0);

    // Keyboard (handy for testing on a computer)
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,F');

    // Actions from the UI scene
    this.onA = () => this.actionA();
    this.onB = () => this.actionB();
    this.onBike = () => this.toggleBike();
    bus.on('actionA', this.onA);
    bus.on('actionB', this.onB);
    bus.on('actionBike', this.onBike);
    this.events.once('shutdown', () => {
      bus.off('actionA', this.onA); bus.off('actionB', this.onB); bus.off('actionBike', this.onBike);
    });
    this.input.keyboard.on('keydown-E', () => this.actionA());
    this.input.keyboard.on('keydown-SPACE', () => this.actionA());
    this.input.keyboard.on('keydown-F', () => this.actionB());

    this.lastHint = null;
    this.sgState = null;
    if (!this.scene.isActive('UI')) this.scene.launch('UI');

    // Arriving at the harbour with Orren's parcel: the string has come loose
    if (mapName === 'harbour' && state.parcel && !state.flags.peekAsked) {
      state.flags.peekAsked = true;
      this.time.delayedCall(700, () => bus.emit('dialogue', peekScene()));
    }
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
    if (tx < 0 || ty < 0 || tx >= this.w.cols || ty >= this.w.rows) return true;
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

  // ----- farming -----
  plotStage(i) {
    const t = state.plots[i].t;
    if (t === null) return -1;
    const g = (absMin() - t) / GROW_MIN;
    return g >= 1 ? 2 : g >= 0.34 ? 1 : 0;
  }
  plotLabel(i) {
    const s = this.plotStage(i);
    if (s < 0) return state.inv.seeds > 0 ? 'Plant' : 'No seeds';
    return s === 2 ? 'Harvest' : 'Growing';
  }
  usePlot(i) {
    const s = this.plotStage(i);
    if (s < 0) {
      if (state.inv.seeds <= 0) { bus.emit('toast', 'No seeds. Orren sells them.'); return; }
      state.inv.seeds--; state.plots[i].t = absMin(); bus.emit('toast', 'Planted a turnip seed.');
    } else if (s === 2) {
      state.inv.turnip++; state.plots[i].t = null; bus.emit('toast', 'Harvested a turnip!'); this.hearts(1);
    } else {
      const left = Math.max(0, GROW_MIN - (absMin() - state.plots[i].t));
      bus.emit('toast', `Still growing (${Math.ceil(left / 60)}h left)`);
    }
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

  labelOf(it) { return typeof it.label === 'function' ? it.label() : it.label; }

  actionA() {
    if (state.dialogOpen || this.leaving || !this.scene.isActive()) return;
    const t = this.nearest();
    if (!t) return;
    if (t.kind === 'talk') {
      state.riding = false; // hop off to chat
      bus.emit('dialogue', talk(t.id));
    } else if (t.kind === 'pet') {
      this.hearts(2);
    } else if (t.kind === 'plot') {
      this.usePlot(t.idx);
    } else if (t.kind === 'fish') {
      state.riding = false;
      bus.emit('fish');
    } else if (t.kind === 'door') {
      if (t.leave) { const r = state.flags.ret || { map: 'home', tx: 7, ty: 13 }; this.goto(r.map, { tx: r.tx, ty: r.ty }, 0); }
      else { state.flags.ret = t.ret; this.goto('room', undefined, 0); }
    } else if (t.kind === 'sign') {
      state.riding = false;
      bus.emit('dialogue', travelScene(t.dest, t.bike, t.walk, (mins) => this.goto(t.to, t.spawn, mins)));
    } else if (t.kind === 'bed') {
      bus.emit('dialogue', bedScene(() => this.doSleep()));
    }
  }

  actionB() {
    if (state.dialogOpen || this.leaving || !this.scene.isActive()) return;
    const d = Math.hypot(this.petBase.x - this.player.x, this.petBase.y - this.player.y);
    if (d > 60) { bus.emit('toast', 'Your friend is too far away.'); return; }
    this.hearts(3);
    this.petHop = 1;
    bus.emit('toast', this.petKind === 'dog' ? 'Munch munch! Woof!' : 'Nom nom. Purr...');
  }

  toggleBike() {
    if (state.dialogOpen || !state.hasBike || state.map === 'room') return;
    state.riding = !state.riding;
  }

  // ----- moving between places -----
  goto(map, spawn, minutes = 0) {
    if (this.leaving) return;
    this.leaving = true;
    const cam = this.cameras.main;
    cam.fadeOut(280, 0, 0, 0);
    cam.once('camerafadeoutcomplete', () => {
      state.minutes += minutes;
      if (map === 'room') state.riding = false;
      state.dialogOpen = false;
      this.scene.restart({ map, spawn });
    });
  }

  doSleep() {
    if (this.leaving) return;
    this.leaving = true;
    const cam = this.cameras.main;
    cam.fadeOut(500, 0, 0, 0);
    cam.once('camerafadeoutcomplete', () => {
      sleep();
      this.leaving = false;
      cam.fadeIn(600, 0, 0, 0);
      bus.emit('toast', 'Good morning!');
    });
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
    if (state.dialogOpen || this.leaving) { vx = 0; vy = 0; }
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

    // Crops
    this.plotSprites.forEach((spr, i) => {
      const s = this.plotStage(i);
      spr.setVisible(s >= 0);
      if (s >= 0) spr.setTexture('crop' + s);
    });

    // Surge: everyone looks a little tinted and strange
    const sg = surge();
    if (sg !== this.sgState) {
      this.sgState = sg;
      for (const n of this.npcs) { if (sg) n.setTint(0xe6b8ff); else n.clearTint(); }
    }

    const t = this.nearest();
    const hint = state.dialogOpen || this.leaving ? '' : (t ? this.labelOf(t) : '');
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
