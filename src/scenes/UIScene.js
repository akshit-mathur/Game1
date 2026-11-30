import { GW, GH, input, state, bus } from '../state.js';

const FONT = '"VT323", "Trebuchet MS", Verdana, sans-serif';
const DARK = '#4a2f1a';

// Colour multiplied over the world, by hour of day (white = no change).
const TINT_STOPS = [
  [0, 0x3a4880], [5, 0x4e5e9a], [7, 0xf2dcc4], [9, 0xffffff],
  [16, 0xffffff], [18, 0xffd2a0], [19.5, 0xd493b4], [21, 0x56659f], [24, 0x3a4880],
];

function tintAt(hour) {
  for (let i = 0; i < TINT_STOPS.length - 1; i++) {
    const [h0, c0] = TINT_STOPS[i], [h1, c1] = TINT_STOPS[i + 1];
    if (hour >= h0 && hour <= h1) {
      const t = (hour - h0) / (h1 - h0);
      const ch = (c, s) => (c >> s) & 255;
      const mix = (s) => Math.round(ch(c0, s) + (ch(c1, s) - ch(c0, s)) * t);
      return (mix(16) << 16) | (mix(8) << 8) | mix(0);
    }
  }
  return 0xffffff;
}

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  create() {
    // Day/night tint (multiplies the world drawn underneath)
    this.tint = this.add.rectangle(0, 0, GW, GH, 0xffffff).setOrigin(0).setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.add.image(0, 0, 'vignette').setOrigin(0).setDisplaySize(GW, GH);

    this.buildHud();
    this.buildJoystick();
    this.buildButtons();
    this.buildDialogue();
    this.buildToast();

    this.onHint = (label) => this.setHint(label);
    this.onDialogue = (d) => this.openDialogue(d);
    this.onToast = (msg) => this.showToast(msg);
    bus.on('hint', this.onHint);
    bus.on('dialogue', this.onDialogue);
    bus.on('toast', this.onToast);
    this.events.once('shutdown', () => {
      bus.off('hint', this.onHint); bus.off('dialogue', this.onDialogue); bus.off('toast', this.onToast);
    });
    this.setHint('');
  }

  // ---------- HUD ----------
  buildHud() {
    const g = this.add.graphics();
    g.fillStyle(0xfff4e0, 0.92).fillRoundedRect(24, 24, 330, 72, 22);
    g.lineStyle(4, 0x8a5a2f, 1).strokeRoundedRect(24, 24, 330, 72, 22);
    g.fillStyle(0xfff4e0, 0.92).fillRoundedRect(GW - 24 - 170, 24, 170, 72, 22);
    g.lineStyle(4, 0x8a5a2f, 1).strokeRoundedRect(GW - 24 - 170, 24, 170, 72, 22);
    this.add.circle(GW - 24 - 170 + 38, 60, 16, 0xf2c14e).setStrokeStyle(4, 0xb98a1f);
    this.coinText = this.add.text(GW - 24 - 170 + 70, 60, '0', { fontFamily: FONT, fontSize: '46px', color: DARK }).setOrigin(0, 0.5);
    this.clockText = this.add.text(48, 60, '', { fontFamily: FONT, fontSize: '40px', color: DARK }).setOrigin(0, 0.5);
    this.add.text(48, 108, 'tap clock: skip 1 hour', { fontFamily: FONT, fontSize: '24px', color: '#ffffff' }).setAlpha(0.8)
      .setShadow(1, 1, '#000000', 2, false, true);
    const zone = this.add.zone(24 + 165, 60, 330, 72).setInteractive();
    zone.on('pointerdown', () => { state.minutes += 60; });
  }

  // ---------- Joystick ----------
  buildJoystick() {
    this.joyId = null;
    this.joyBase = this.add.circle(0, 0, 90, 0xffffff, 0.18).setStrokeStyle(5, 0xffffff, 0.45).setVisible(false);
    this.joyKnob = this.add.circle(0, 0, 40, 0xffffff, 0.5).setVisible(false);
    this.input.addPointer(2);

    this.input.on('pointerdown', (p, over) => {
      if (state.dialogOpen) { this.advanceDialogue(); return; }
      if (over && over.length) return;
      if (this.joyId !== null) return;
      this.joyId = p.id;
      this.joyOrigin = { x: p.x, y: p.y };
      this.joyBase.setPosition(p.x, p.y).setVisible(true);
      this.joyKnob.setPosition(p.x, p.y).setVisible(true);
    });
    this.input.on('pointermove', (p) => {
      if (p.id !== this.joyId) return;
      let dx = p.x - this.joyOrigin.x, dy = p.y - this.joyOrigin.y;
      const d = Math.hypot(dx, dy), max = 90;
      if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
      this.joyKnob.setPosition(this.joyOrigin.x + dx, this.joyOrigin.y + dy);
      input.x = dx / max; input.y = dy / max;
    });
    const release = (p) => {
      if (p.id !== this.joyId) return;
      this.joyId = null; input.x = 0; input.y = 0;
      this.joyBase.setVisible(false); this.joyKnob.setVisible(false);
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  // ---------- Buttons ----------
  makeButton(x, y, r, label, fontSize, onPress) {
    const c = this.add.container(x, y);
    const disc = this.add.circle(0, 0, r, 0xfff4e0, 0.92).setStrokeStyle(6, 0x8a5a2f);
    const txt = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: fontSize + 'px', color: DARK }).setOrigin(0.5);
    c.add([disc, txt]);
    const zone = this.add.zone(x, y, r * 2 + 20, r * 2 + 20).setInteractive();
    zone.on('pointerdown', () => {
      this.tweens.add({ targets: c, scale: 0.88, duration: 70, yoyo: true });
      onPress();
    });
    c.disc = disc; c.zone = zone;
    return c;
  }

  buildButtons() {
    this.btnA = this.makeButton(GW - 100, GH - 160, 66, 'A', 52, () => {
      if (state.dialogOpen) this.advanceDialogue(); else bus.emit('actionA');
    });
    this.btnB = this.makeButton(GW - 250, GH - 110, 48, 'Feed', 24, () => {
      if (!state.dialogOpen) bus.emit('actionB');
    });
    this.btnBike = this.makeButton(GW - 235, GH - 285, 50, 'Bike', 34, () => {
      if (!state.dialogOpen) bus.emit('actionBike');
    });
    this.btnBike.setVisible(false);
    this.btnBike.zone.disableInteractive();
    this.hintText = this.add.text(GW - 100, GH - 254, '', {
      fontFamily: FONT, fontSize: '38px', color: '#ffffff',
    }).setOrigin(0.5).setShadow(2, 2, '#000000', 3, false, true);
  }

  setHint(label) {
    this.hintText.setText(label || '');
    this.btnA.setAlpha(label ? 1 : 0.5);
  }

  // ---------- Dialogue ----------
  buildDialogue() {
    const x = 24, y = GH - 340, w = GW - 48, h = 300;
    this.dlg = this.add.container(0, 0).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(0xfff4e0, 0.97).fillRoundedRect(x, y, w, h, 28);
    g.lineStyle(6, 0x8a5a2f, 1).strokeRoundedRect(x, y, w, h, 28);
    g.fillStyle(0x8a5a2f, 1).fillRoundedRect(x + 28, y - 30, 220, 56, 18);
    this.dlgName = this.add.text(x + 138, y - 2, '', { fontFamily: FONT, fontSize: '40px', color: '#fff4e0' }).setOrigin(0.5);
    this.dlgBody = this.add.text(x + 36, y + 48, '', {
      fontFamily: FONT, fontSize: '46px', color: DARK, wordWrap: { width: w - 72 }, lineSpacing: 8,
    });
    this.dlgArrow = this.add.text(x + w - 50, y + h - 40, '▼', { fontFamily: FONT, fontSize: '38px', color: '#8a5a2f' }).setOrigin(0.5);
    this.tweens.add({ targets: this.dlgArrow, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
    this.dlg.add([g, this.dlgName, this.dlgBody, this.dlgArrow]);
    this.dlg.setDepth(10);
    this.dlgState = { lines: [], i: 0, typing: false, full: '' };
  }

  openDialogue({ name, lines, id }) {
    if (state.dialogOpen) return;
    state.dialogOpen = true;
    this.dlgId = id;
    lines = lines.map((l) => l.replace(/\{name\}/g, state.name));
    input.x = 0; input.y = 0;
    this.joyId = null; this.joyBase.setVisible(false); this.joyKnob.setVisible(false);
    this.btnA.setVisible(false); this.btnB.setVisible(false); this.hintText.setVisible(false); this.btnBike.setVisible(false);
    this.dlgName.setText(name);
    this.dlgState.lines = lines; this.dlgState.i = 0;
    this.dlg.setVisible(true);
    this.typeLine();
  }

  typeLine() {
    const s = this.dlgState;
    s.full = s.lines[s.i]; s.typing = true; this.dlgBody.setText('');
    let n = 0;
    if (this.typeTimer) this.typeTimer.remove();
    this.typeTimer = this.time.addEvent({
      delay: 22, repeat: s.full.length - 1,
      callback: () => {
        n++; this.dlgBody.setText(s.full.slice(0, n));
        if (n >= s.full.length) s.typing = false;
      },
    });
  }

  advanceDialogue() {
    const s = this.dlgState;
    if (s.typing) {
      if (this.typeTimer) this.typeTimer.remove();
      this.dlgBody.setText(s.full); s.typing = false; return;
    }
    s.i++;
    if (s.i >= s.lines.length) {
      this.dlg.setVisible(false);
      this.btnA.setVisible(true); this.btnB.setVisible(true); this.hintText.setVisible(true);
      bus.emit('dialogue-end', this.dlgId);
      // Re-open guard: stay "open" one tick so the same tap does not instantly retrigger A
      this.time.delayedCall(120, () => { state.dialogOpen = false; });
      return;
    }
    this.typeLine();
  }

  // ---------- Toast ----------
  buildToast() {
    this.toast = this.add.text(GW / 2, 190, '', {
      fontFamily: FONT, fontSize: '40px', color: '#4a2f1a',
      backgroundColor: '#fff4e0', padding: { x: 24, y: 14 },
    }).setOrigin(0.5).setAlpha(0).setDepth(20);
  }

  showToast(msg) {
    this.toast.setText(msg);
    this.tweens.killTweensOf(this.toast);
    this.toast.setAlpha(1);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1300, duration: 500 });
  }

  // ---------- Clock + tint ----------
  update(time, delta) {
    // Bike button appears once the bike has been given, and switches between Bike / Walk
    const showBike = state.hasBike && !state.dialogOpen;
    this.btnBike.setVisible(showBike);
    if (showBike) this.btnBike.zone.setInteractive(); else this.btnBike.zone.disableInteractive();
    this.btnBike.list[1].setText(state.riding ? 'Walk' : 'Bike');
    if (!state.dialogOpen) state.minutes += (delta / 1000) * 2; // 2 game minutes per second
    if (state.minutes >= 1440) { state.minutes -= 1440; state.day++; }
    const m = Math.floor(state.minutes / 5) * 5;
    const h24 = Math.floor(m / 60) % 24, mm = m % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    this.clockText.setText(`Day ${state.day}  ${h12}:${String(mm).padStart(2, '0')} ${ampm}`);
    this.coinText.setText(String(state.coins));
    this.tint.setFillStyle(tintAt(state.minutes / 60), 1);
  }
}
