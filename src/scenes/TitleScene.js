import { GW, GH, state } from '../state.js';

const FONT = '"Pixelify Sans", "Trebuchet MS", Verdana, sans-serif';

export default class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const cx = GW / 2;
    // Soft sunset sky + sea + grass bands
    this.add.rectangle(0, 0, GW, GH, 0xfbd9a8).setOrigin(0);
    this.add.rectangle(0, 0, GW, 420, 0xf7c08a).setOrigin(0);
    this.add.rectangle(0, 360, GW, 70, 0x9fd8f0).setOrigin(0);
    this.add.rectangle(0, 430, GW, GH - 430, 0x8fcf72).setOrigin(0);
    this.add.circle(cx, 330, 90, 0xffe9a8).setAlpha(0.9);
    this.add.rectangle(0, 400, GW, 40, 0x4fa8da).setOrigin(0).setAlpha(0.9);

    this.add.text(cx, 140, 'Cosy Coast', { fontFamily: FONT, fontSize: '96px', fontStyle: 'bold', color: '#5a3a22' }).setOrigin(0.5);
    this.add.text(cx, 225, '(working title)', { fontFamily: FONT, fontSize: '28px', color: '#7a5a42' }).setOrigin(0.5);
    this.add.text(cx, 540, 'Choose your companion', { fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#3b2a1a' }).setOrigin(0.5);

    this.makeChoice(cx - 170, 800, 'dog', 'Dog');
    this.makeChoice(cx + 170, 800, 'cat', 'Cat');

    this.add.text(cx, GH - 80, 'Tap to choose', { fontFamily: FONT, fontSize: '26px', color: '#3b2a1a' }).setOrigin(0.5).setAlpha(0.7);
  }

  makeChoice(x, y, key, label) {
    const card = this.add.rectangle(x, y, 280, 360, 0xfff4e0).setStrokeStyle(8, 0x8a5a2f);
    const spr = this.add.sprite(x, y - 20, key, 'f0').setScale(12);
    this.add.text(x, y + 130, label, { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#5a3a22' }).setOrigin(0.5);
    let f = 0;
    this.time.addEvent({ delay: 380, loop: true, callback: () => { f = 1 - f; spr.setFrame('f' + f); } });
    card.setInteractive({ useHandCursor: true });
    card.on('pointerover', () => card.setFillStyle(0xffe9bd));
    card.on('pointerout', () => card.setFillStyle(0xfff4e0));
    card.on('pointerdown', () => {
      state.pet = key;
      this.scene.start('World', { pet: key });
    });
  }
}
