import { GW, GH, state, newGame } from '../state.js';

const FONT = '"VT323", "Trebuchet MS", Verdana, sans-serif';
const DARK = '#4a2f1a';

// Name, look and companion
export default class CreateScene extends Phaser.Scene {
  constructor() { super('Create'); }

  create() {
    const cx = GW / 2;
    this.look = state.look || 'boy';
    this.pet = state.pet || 'dog';

    this.add.rectangle(0, 0, GW, GH, 0xfbd9a8).setOrigin(0);
    this.add.rectangle(0, 0, GW, 150, 0xf7c08a).setOrigin(0);
    this.add.text(cx, 75, 'Who are you?', { fontFamily: FONT, fontSize: '88px', color: '#5a3a22' }).setOrigin(0.5);

    // --- Look ---
    this.label(cx, 200, 'Your look');
    this.lookCards = {
      boy: this.card(cx - 150, 360, 250, 260, 'kid_boy', 'down0', 9, 'Boy', () => this.pickLook('boy')),
      girl: this.card(cx + 150, 360, 250, 260, 'kid_girl', 'down0', 9, 'Girl', () => this.pickLook('girl')),
    };

    // --- Name ---
    this.label(cx, 580, 'Your name');
    this.nameInput = this.add.dom(cx, 660, 'input',
      'width: 420px; height: 74px; font: 54px VT323, monospace; text-align: center; color: #4a2f1a; ' +
      'background: #fff4e0; border: 6px solid #8a5a2f; border-radius: 16px; outline: none; padding: 0 12px; box-sizing: border-box;');
    const el = this.nameInput.node;
    el.setAttribute('maxlength', '12');
    el.setAttribute('placeholder', 'Kai');
    el.setAttribute('autocomplete', 'off');
    el.setAttribute('autocapitalize', 'words');
    el.value = state.name && state.name !== 'Kai' ? state.name : '';

    // --- Companion ---
    this.label(cx, 770, 'Your companion');
    this.petCards = {
      dog: this.card(cx - 150, 930, 250, 250, 'dog', 'f0', 9, 'Dog', () => this.pickPet('dog')),
      cat: this.card(cx + 150, 930, 250, 250, 'cat', 'f0', 9, 'Cat', () => this.pickPet('cat')),
    };

    // --- Begin ---
    const btn = this.add.rectangle(cx, 1170, 380, 100, 0xfff4e0).setStrokeStyle(8, 0x8a5a2f).setInteractive({ useHandCursor: true });
    this.add.text(cx, 1170, 'Begin', { fontFamily: FONT, fontSize: '66px', color: DARK }).setOrigin(0.5);
    btn.on('pointerover', () => btn.setFillStyle(0xffe9bd));
    btn.on('pointerout', () => btn.setFillStyle(0xfff4e0));
    btn.on('pointerdown', () => this.begin());

    this.pickLook(this.look);
    this.pickPet(this.pet);
  }

  label(x, y, text) {
    this.add.text(x, y, text, { fontFamily: FONT, fontSize: '50px', color: '#5a3a22' }).setOrigin(0.5);
  }

  card(x, y, w, h, key, frame, scale, label, onTap) {
    const rect = this.add.rectangle(x, y, w, h, 0xfff4e0).setStrokeStyle(8, 0x8a5a2f).setInteractive({ useHandCursor: true });
    this.add.sprite(x, y - 25, key, frame).setScale(scale);
    this.add.text(x, y + h / 2 - 42, label, { fontFamily: FONT, fontSize: '50px', color: DARK }).setOrigin(0.5);
    rect.on('pointerdown', onTap);
    return rect;
  }

  mark(cards, chosen) {
    for (const [k, rect] of Object.entries(cards)) {
      const on = k === chosen;
      rect.setFillStyle(on ? 0xffe3a8 : 0xfff4e0);
      rect.setStrokeStyle(on ? 12 : 8, on ? 0xd9484f : 0x8a5a2f);
    }
  }

  pickLook(k) { this.look = k; this.mark(this.lookCards, k); }
  pickPet(k) { this.pet = k; this.mark(this.petCards, k); }

  begin() {
    const raw = (this.nameInput.node.value || '').trim().replace(/\s+/g, ' ');
    newGame();
    state.name = raw || 'Kai';
    state.look = this.look;
    state.pet = this.pet;
    this.nameInput.node.blur();
    this.scene.start('World', { pet: this.pet });
  }
}
