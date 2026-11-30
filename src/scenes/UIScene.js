import { GW, GH, input, state, bus, monthOf, dayInMonth } from '../state.js';
import { newDay, journalReady, journalEntries, computeEnding, surge } from '../story.js';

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
    if (hour >= h0 && hour <= h1) return mixColor(c0, c1, (hour - h0) / (h1 - h0));
  }
  return 0xffffff;
}
function mixColor(c0, c1, t) {
  const ch = (c, s) => (c >> s) & 255;
  const mix = (s) => Math.round(ch(c0, s) + (ch(c1, s) - ch(c0, s)) * t);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  create() {
    this.modal = false;
    this.dlgActive = false;
    this.choosing = false;
    this.noAdvanceUntil = 0;
    this.fishState = null;

    // Day/night tint (multiplies the world drawn underneath)
    this.tint = this.add.rectangle(0, 0, GW, GH, 0xffffff).setOrigin(0).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.add.image(0, 0, 'vignette').setOrigin(0).setDisplaySize(GW, GH);
    this.flash = this.add.rectangle(0, 0, GW, GH, 0xf0e0ff).setOrigin(0).setAlpha(0).setDepth(40);

    this.buildHud();
    this.buildJoystick();
    this.buildButtons();
    this.buildDialogue();
    this.buildToast();

    this.onHint = (label) => this.setHint(label);
    this.onDialogue = (d) => this.openDialogue(d);
    this.onToast = (msg) => this.showToast(msg);
    this.onFish = () => this.startFishing();
    this.onJournal = () => this.time.delayedCall(220, () => this.openJournal());
    this.onNewDay = () => this.dayChanged();
    bus.on('hint', this.onHint);
    bus.on('dialogue', this.onDialogue);
    bus.on('toast', this.onToast);
    bus.on('fish', this.onFish);
    bus.on('journal', this.onJournal);
    bus.on('newday', this.onNewDay);
    this.events.once('shutdown', () => {
      bus.off('hint', this.onHint); bus.off('dialogue', this.onDialogue); bus.off('toast', this.onToast);
      bus.off('fish', this.onFish); bus.off('journal', this.onJournal); bus.off('newday', this.onNewDay);
    });
    this.setHint('');
  }

  // ---------- HUD ----------
  buildHud() {
    const g = this.add.graphics();
    const cw = 420;
    g.fillStyle(0xfff4e0, 0.92).fillRoundedRect(24, 24, cw, 72, 22);
    g.lineStyle(4, 0x8a5a2f, 1).strokeRoundedRect(24, 24, cw, 72, 22);
    const cx = GW - 24 - 150;
    g.fillStyle(0xfff4e0, 0.92).fillRoundedRect(cx, 24, 150, 72, 22);
    g.lineStyle(4, 0x8a5a2f, 1).strokeRoundedRect(cx, 24, 150, 72, 22);
    this.add.circle(cx + 34, 60, 16, 0xf2c14e).setStrokeStyle(4, 0xb98a1f);
    this.coinText = this.add.text(cx + 62, 60, '0', { fontFamily: FONT, fontSize: '46px', color: DARK }).setOrigin(0, 0.5);
    this.clockText = this.add.text(44, 60, '', { fontFamily: FONT, fontSize: '38px', color: DARK }).setOrigin(0, 0.5);
    this.invText = this.add.text(30, 106, '', { fontFamily: FONT, fontSize: '30px', color: '#ffffff' }).setShadow(1, 1, '#000000', 2, false, true);
    this.subHint = this.add.text(30, 140, '', { fontFamily: FONT, fontSize: '26px', color: '#ffffff' }).setAlpha(0.85).setShadow(1, 1, '#000000', 2, false, true);
    const zone = this.add.zone(24 + cw / 2, 60, cw, 72).setInteractive();
    zone.on('pointerdown', () => { if (!state.dialogOpen) state.minutes += 60; });
  }

  // ---------- Joystick ----------
  buildJoystick() {
    this.joyId = null;
    this.joyBase = this.add.circle(0, 0, 90, 0xffffff, 0.18).setStrokeStyle(5, 0xffffff, 0.45).setVisible(false);
    this.joyKnob = this.add.circle(0, 0, 40, 0xffffff, 0.5).setVisible(false);
    this.input.addPointer(2);

    this.input.on('pointerdown', (p, over) => {
      if (state.dialogOpen) {
        if (this.dlgActive && !this.choosing && this.time.now > this.noAdvanceUntil) this.advanceDialogue();
        return;
      }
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
    this.btnA = this.makeButton(GW - 100, GH - 160, 66, 'A', 52, () => { if (!state.dialogOpen) bus.emit('actionA'); });
    this.btnB = this.makeButton(GW - 250, GH - 110, 48, 'Feed', 24, () => { if (!state.dialogOpen) bus.emit('actionB'); });
    this.btnBike = this.makeButton(GW - 235, GH - 285, 50, 'Bike', 34, () => { if (!state.dialogOpen) bus.emit('actionBike'); });
    this.btnBike.setVisible(false);
    this.btnBike.zone.disableInteractive();
    this.hintText = this.add.text(GW - 100, GH - 254, '', { fontFamily: FONT, fontSize: '38px', color: '#ffffff' })
      .setOrigin(0.5).setShadow(2, 2, '#000000', 3, false, true);
  }

  setControls(v) {
    this.btnA.setVisible(v); this.btnB.setVisible(v); this.hintText.setVisible(v);
    if (v) { this.btnA.zone.setInteractive(); this.btnB.zone.setInteractive(); } else { this.btnA.zone.disableInteractive(); this.btnB.zone.disableInteractive(); }
    if (!v) { input.x = 0; input.y = 0; this.joyId = null; this.joyBase.setVisible(false); this.joyKnob.setVisible(false); }
  }

  setHint(label) {
    this.hintText.setText(label || '');
    this.btnA.setAlpha(label ? 1 : 0.5);
  }

  // ---------- Dialogue (steps: text lines, choices and small actions) ----------
  buildDialogue() {
    const x = 24, y = GH - 340, w = GW - 48, h = 300;
    this.dlgBox = { x, y, w, h };
    this.dlg = this.add.container(0, 0).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(0xfff4e0, 0.97).fillRoundedRect(x, y, w, h, 28);
    g.lineStyle(6, 0x8a5a2f, 1).strokeRoundedRect(x, y, w, h, 28);
    this.dlgTag = this.add.container(0, 0);
    const tg = this.add.graphics();
    tg.fillStyle(0x8a5a2f, 1).fillRoundedRect(x + 28, y - 30, 250, 56, 18);
    this.dlgName = this.add.text(x + 153, y - 2, '', { fontFamily: FONT, fontSize: '40px', color: '#fff4e0' }).setOrigin(0.5);
    this.dlgTag.add([tg, this.dlgName]);
    this.dlgBody = this.add.text(x + 36, y + 48, '', {
      fontFamily: FONT, fontSize: '46px', color: DARK, wordWrap: { width: w - 72 }, lineSpacing: 8,
    });
    this.dlgArrow = this.add.text(x + w - 50, y + h - 40, '▼', { fontFamily: FONT, fontSize: '38px', color: '#8a5a2f' }).setOrigin(0.5);
    this.tweens.add({ targets: this.dlgArrow, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
    this.dlg.add([g, this.dlgTag, this.dlgBody, this.dlgArrow]);
    this.dlg.setDepth(10);
    this.dlgState = { typing: false, full: '' };
    this.choiceObjs = [];
    this.queue = [];
  }

  openDialogue({ name, steps, id }) {
    if (state.dialogOpen) return;
    state.dialogOpen = true;
    this.dlgActive = true;
    this.dlgId = id;
    input.x = 0; input.y = 0;
    this.setControls(false);
    this.dlgName.setText(name || '');
    this.dlgTag.setVisible(!!name);
    this.queue = steps.slice();
    this.dlg.setVisible(true);
    this.nextStep();
  }

  nextStep() {
    while (this.queue.length) {
      const s = this.queue.shift();
      if (typeof s === 'string') { this.typeLine(s); return; }
      if (s.fn) { s.fn(); continue; }
      if (s.choice) { this.showChoices(s.choice); return; }
    }
    this.closeDialogue();
  }

  typeLine(text) {
    const s = this.dlgState;
    s.full = text.replace(/\{name\}/g, state.name); s.typing = true; this.dlgBody.setText('');
    this.dlgArrow.setVisible(true);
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
    this.nextStep();
  }

  showChoices(opts) {
    this.choosing = true;
    this.dlgArrow.setVisible(false);
    if (this.dlgState.typing) { if (this.typeTimer) this.typeTimer.remove(); this.dlgBody.setText(this.dlgState.full); this.dlgState.typing = false; }
    const H = 96, gap = 14, n = opts.length;
    opts.forEach((o, i) => {
      const y = this.dlgBox.y - 24 - (n - i) * (H + gap) + gap + H / 2;
      const c = this.add.container(GW / 2, y).setDepth(11);
      const bg = this.add.rectangle(0, 0, GW - 48, H, 0xfff4e0, 0.97).setStrokeStyle(6, 0x8a5a2f);
      const t = this.add.text(0, 0, o.t, { fontFamily: FONT, fontSize: '38px', color: DARK, align: 'center', wordWrap: { width: GW - 110 } }).setOrigin(0.5);
      c.add([bg, t]);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => this.pickChoice(o));
      this.choiceObjs.push(c);
    });
  }

  pickChoice(o) {
    if (!this.choosing) return;
    this.choosing = false;
    for (const c of this.choiceObjs) c.destroy();
    this.choiceObjs = [];
    this.noAdvanceUntil = this.time.now + 300;
    if (o.do) o.do();
    if (o.say && o.say.length) this.queue.unshift(...o.say);
    this.nextStep();
  }

  closeDialogue() {
    this.dlg.setVisible(false);
    this.dlgActive = false;
    const id = this.dlgId;
    bus.emit('dialogue-end', id);
    this.time.delayedCall(120, () => {
      if (!this.modal) { state.dialogOpen = false; this.setControls(true); }
    });
  }

  // ---------- Toast ----------
  buildToast() {
    this.toast = this.add.text(GW / 2, 215, '', {
      fontFamily: FONT, fontSize: '40px', color: '#4a2f1a',
      backgroundColor: '#fff4e0', padding: { x: 24, y: 14 }, align: 'center', wordWrap: { width: GW - 100 },
    }).setOrigin(0.5, 0).setAlpha(0).setDepth(50);
  }

  showToast(msg) {
    this.toast.setText(msg);
    this.tweens.killTweensOf(this.toast);
    this.toast.setAlpha(1);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1700, duration: 500 });
  }

  // ---------- Modals (fishing, journal, ending) ----------
  openModal() { this.modal = true; state.dialogOpen = true; this.setControls(false); }
  closeModal() {
    this.modal = false;
    this.time.delayedCall(120, () => { if (!this.modal) { state.dialogOpen = false; this.setControls(true); } });
  }

  panel(x, y, w, h) {
    const c = this.add.container(0, 0).setDepth(30);
    const g = this.add.graphics();
    g.fillStyle(0xfff4e0, 0.98).fillRoundedRect(x, y, w, h, 28);
    g.lineStyle(6, 0x8a5a2f, 1).strokeRoundedRect(x, y, w, h, 28);
    c.add(g);
    return c;
  }

  button(cx, cy, w, h, label, fn) {
    const c = this.add.container(cx, cy);
    const bg = this.add.rectangle(0, 0, w, h, 0xfff4e0).setStrokeStyle(6, 0x8a5a2f).setInteractive({ useHandCursor: true });
    const t = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: '44px', color: DARK }).setOrigin(0.5);
    c.add([bg, t]);
    bg.on('pointerdown', fn);
    return c;
  }

  // Fishing: wait for a bite, then tap while the marker is over the green zone.
  startFishing() {
    if (state.dialogOpen) return;
    this.openModal();
    const x = 50, y = 790, w = GW - 100, h = 440;
    const ui = this.panel(x, y, w, h);
    const title = this.add.text(GW / 2, y + 50, 'Fishing', { fontFamily: FONT, fontSize: '58px', color: DARK }).setOrigin(0.5);
    const status = this.add.text(GW / 2, y + 125, 'Waiting for a bite...', { fontFamily: FONT, fontSize: '40px', color: DARK, align: 'center', wordWrap: { width: w - 60 } }).setOrigin(0.5);
    const bx = x + 50, bw = w - 100, by = y + 250;
    const track = this.add.rectangle(bx, by, bw, 44, 0xd9c8a0).setOrigin(0, 0.5).setStrokeStyle(4, 0x8a5a2f);
    const zw = 130, zc = bx + 90 + Math.random() * (bw - 180);
    const zone = this.add.rectangle(zc, by, zw, 44, 0x74c673).setStrokeStyle(4, 0x35803f).setVisible(false);
    const mark = this.add.rectangle(bx, by, 10, 64, 0xd9484f).setVisible(false);
    const tap = this.add.text(GW / 2, y + h - 60, 'Tap anywhere to reel in', { fontFamily: FONT, fontSize: '34px', color: '#8a5a2f' }).setOrigin(0.5).setVisible(false);
    ui.add([title, status, track, zone, mark, tap]);
    const hit = this.add.zone(0, 0, GW, GH).setOrigin(0).setInteractive().setDepth(31);
    this.fishState = { ui, status, mark, zone, tap, hit, bx, bw, zc, zw, stage: 'wait', t: 0, wait: 1000 + Math.random() * 1600 };
    hit.on('pointerdown', () => this.fishTap());
  }

  fishTap() {
    const f = this.fishState;
    if (!f) return;
    if (f.stage === 'wait') { this.fishEnd(0, 'Too early! The fish got spooked.'); return; }
    if (f.stage !== 'bite') return;
    const d = Math.abs(f.mark.x - f.zc);
    if (d < 20) this.fishEnd(15, 'A big one! +15 coins worth of fish.');
    else if (d < f.zw / 2) this.fishEnd(8, 'Nice catch! A small fish.');
    else this.fishEnd(0, 'It slipped away...');
  }

  fishEnd(value, msg) {
    const f = this.fishState;
    f.stage = 'done';
    f.status.setText(msg); f.mark.setVisible(false); f.tap.setVisible(false);
    if (value > 0) { state.inv.fish++; state.inv.fishValue += value; }
    state.minutes += 10;
    this.time.delayedCall(1100, () => {
      f.ui.destroy(); f.hit.destroy();
      this.fishState = null;
      this.closeModal();
    });
  }

  openJournal() {
    if (this.modal) return;
    if (!journalReady()) { this.showToast('Your journal has little new to say yet. Try again in a couple of days.'); return; }
    this.openModal();
    const entries = journalEntries();
    const x = 40, y = 200, w = GW - 80, h = 900;
    const ui = this.panel(x, y, w, h);
    ui.add(this.add.text(GW / 2, y + 56, 'Your Journal', { fontFamily: FONT, fontSize: '64px', color: DARK }).setOrigin(0.5));
    let cy = y + 130;
    for (const e of entries) {
      ui.add(this.add.text(x + 44, cy, e.label, { fontFamily: FONT, fontSize: '50px', color: DARK }));
      ui.add(this.add.rectangle(x + 44, cy + 78, w - 88, 24, 0xe4d6b8).setOrigin(0, 0.5).setStrokeStyle(3, 0x8a5a2f));
      ui.add(this.add.rectangle(x + 44, cy + 78, Math.max(10, (w - 88) * e.lean), 24, 0x6aa5a0).setOrigin(0, 0.5));
      ui.add(this.add.text(x + 44, cy + 104, `Lately: ${e.word}`, { fontFamily: FONT, fontSize: '32px', color: '#8a5a2f' }));
      ui.add(this.add.text(x + 44, cy + 148, e.line, { fontFamily: FONT, fontSize: '38px', color: DARK, wordWrap: { width: w - 88 }, lineSpacing: 6 }));
      cy += 290;
    }
    ui.add(this.add.text(GW / 2, y + h - 130, 'No value is good or bad.\nThis is only where you have leaned.', { fontFamily: FONT, fontSize: '30px', color: '#8a5a2f', align: 'center' }).setOrigin(0.5));
    const btn = this.button(GW / 2, y + h - 56, 260, 80, 'Close', () => { ui.destroy(); btn.destroy(); this.closeModal(); });
    btn.setDepth(31);
  }

  // ---------- Ending card ----------
  showEnding() {
    if (state.ended) return;
    state.ended = true;
    this.openModal();
    const e = computeEnding();
    const root = this.add.container(0, 0).setDepth(60);
    const bg = this.add.rectangle(0, 0, GW, GH, 0xfff4e0).setOrigin(0).setInteractive();
    root.add(bg);
    root.setAlpha(0);
    this.tweens.add({ targets: root, alpha: 1, duration: 900 });
    const T = (x, y, s, size, color = DARK, extra = {}) => { const t = this.add.text(x, y, s, { fontFamily: FONT, fontSize: size + 'px', color, ...extra }); root.add(t); return t; };

    const page1 = this.add.container(0, 0); root.add(page1);
    const page2 = this.add.container(0, 0).setVisible(false); root.add(page2);
    const into = (page, t) => { root.remove(t); page.add(t); return t; };

    into(page1, T(GW / 2, 130, 'THE TWO MONTHS ARE UP', 40, '#8a5a2f')).setOrigin(0.5);
    into(page1, T(GW / 2, 250, e.title, 104)).setOrigin(0.5);
    into(page1, T(GW / 2, 330, e.text, 40, DARK, { align: 'center', wordWrap: { width: 620 }, lineSpacing: 8 })).setOrigin(0.5, 0);
    into(page1, T(GW / 2, 690, 'Where you leaned', 50)).setOrigin(0.5);
    e.values.forEach((v, i) => {
      const y = 770 + i * 74;
      into(page1, T(50, y, v.label, 38)).setOrigin(0, 0.5);
      const track = this.add.rectangle(300, y, 370, 28, 0xe4d6b8).setOrigin(0, 0.5).setStrokeStyle(3, 0x8a5a2f);
      const fill = this.add.rectangle(300, y, Math.max(10, 370 * v.lean), 28, 0x6aa5a0).setOrigin(0, 0.5);
      page1.add([track, fill]);
    });
    into(page1, T(GW / 2, 1160, 'No value is good or bad. This is only where you leaned.', 30, '#8a5a2f')).setOrigin(0.5);
    const next = this.button(GW / 2, 1220, 300, 84, 'Next', () => { page1.setVisible(false); page2.setVisible(true); next.destroy(); });
    next.setDepth(61);

    let y = 90;
    const P = (s, size, color = DARK) => { const t = into(page2, T(50, y, s, size, color, { wordWrap: { width: 620 }, lineSpacing: 6 })); y += t.height + 20; return t; };
    P('The mirror', 54);
    for (const m of e.mirror) P(m, 36);
    y += 14;
    P('Talk about it', 54);
    for (const qn of e.questions) P(qn, 36);
    y = Math.max(y + 10, 0);
    into(page2, T(GW / 2, 1112, 'This is the v1 slice. The full game has 6 months\nand a third town.', 30, '#8a5a2f', { align: 'center' })).setOrigin(0.5);
    const again = this.button(GW / 2, 1210, 340, 90, 'Play again', () => {
      this.scene.stop('World');
      this.scene.start('Title');
    });
    again.setDepth(61);
    page2.add(again);
  }

  // ---------- day changes and the surge ----------
  dayChanged() {
    if (state.day > 6) { this.time.delayedCall(400, () => this.showEnding()); return; }
    this.showToast(`Month ${monthOf(state.day)}, Day ${dayInMonth(state.day)}`);
  }

  startSurge() {
    state.surgeDone = true; state.surgeDay = state.day;
    this.flash.setAlpha(0.95);
    this.tweens.add({ targets: this.flash, alpha: 0, duration: 1400, ease: 'Sine.out' });
    const w = this.scene.get('World');
    if (w && w.cameras && w.cameras.main) w.cameras.main.shake(900, 0.006);
    this.showToast('A Surge ripples through the coast. Everyone feels it.');
  }

  // ---------- Clock + tint ----------
  update(time, delta) {
    const showBike = state.hasBike && !state.dialogOpen && state.map !== 'room';
    this.btnBike.setVisible(showBike);
    if (showBike) this.btnBike.zone.setInteractive(); else this.btnBike.zone.disableInteractive();
    this.btnBike.list[1].setText(state.riding ? 'Walk' : 'Bike');

    if (this.fishState) {
      const f = this.fishState;
      f.t += delta;
      if (f.stage === 'wait' && f.t > f.wait) {
        f.stage = 'bite'; f.t = 0;
        f.status.setText('A bite! Tap when the marker is in the green!');
        f.zone.setVisible(true); f.mark.setVisible(true); f.tap.setVisible(true);
      } else if (f.stage === 'bite') {
        f.mark.x = f.bx + f.bw * (0.5 + 0.5 * Math.sin(f.t * 0.0048 - Math.PI / 2));
        if (f.t > 3000) this.fishEnd(0, 'Too slow. It got away.');
      }
    }

    if (!state.dialogOpen && !state.ended) state.minutes += (delta / 1000) * 3; // 3 game minutes per second
    if (state.minutes >= 1440 && !state.ended) { state.minutes -= 1440; newDay(); }

    // One Surge, at the start of month 2
    if (!state.surgeDone && state.day >= 4 && !state.dialogOpen && !state.ended) {
      if (!state.surgeWarned && state.minutes >= 630) { state.surgeWarned = true; this.showToast('The air hums. Something is about to happen...'); }
      if (state.minutes >= 660) this.startSurge();
    }

    const m = Math.floor(state.minutes / 5) * 5;
    const h24 = Math.floor(m / 60) % 24, mm = m % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const d = Math.min(state.day, 6);
    this.clockText.setText(`Month ${monthOf(d)}, Day ${dayInMonth(d)}  ${h12}:${String(mm).padStart(2, '0')} ${ampm}`);
    this.coinText.setText(String(state.coins));
    const inv = [];
    if (state.inv.seeds) inv.push(`Seeds ${state.inv.seeds}`);
    if (state.inv.turnip) inv.push(`Turnips ${state.inv.turnip}`);
    if (state.inv.fish) inv.push(`Fish ${state.inv.fish}`);
    if (state.parcel) inv.push('Parcel');
    this.invText.setText(inv.join('   '));
    const sg = surge();
    this.subHint.setText(sg ? 'The Surge hums through everyone today' : 'tap the clock: skip 1 hour');

    let col = tintAt(state.minutes / 60);
    if (sg) col = mixColor(col, 0xc8a0ff, 0.5 + 0.12 * Math.sin(time / 380));
    this.tint.setFillStyle(col, 1);
  }
}
