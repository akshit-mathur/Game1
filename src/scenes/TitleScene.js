import { GW, GH } from '../state.js';

const FONT = '"VT323", "Trebuchet MS", Verdana, sans-serif';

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

    this.add.text(cx, 150, 'Cosy Coast', { fontFamily: FONT, fontSize: '130px', color: '#5a3a22' }).setOrigin(0.5);
    this.add.text(cx, 245, '(working title)', { fontFamily: FONT, fontSize: '36px', color: '#7a5a42' }).setOrigin(0.5);

    // Two small buddies on the grass
    this.add.sprite(cx - 70, 640, 'kid_boy', 'down0').setScale(8);
    this.add.sprite(cx + 70, 640, 'kid_girl', 'down0').setScale(8);

    this.add.text(cx, 790, 'A quiet little adventure about\nleaving home, making friends,\nand the choices that follow.', {
      fontFamily: FONT, fontSize: '44px', color: '#3b2a1a', align: 'center', lineSpacing: 6,
    }).setOrigin(0.5);

    this.add.text(cx, 960, 'There is more than one way this story can end.', {
      fontFamily: FONT, fontSize: '38px', color: '#5a3a22', align: 'center', wordWrap: { width: 600 },
    }).setOrigin(0.5);

    const btn = this.add.rectangle(cx, 1120, 360, 110, 0xfff4e0).setStrokeStyle(8, 0x8a5a2f).setInteractive({ useHandCursor: true });
    this.add.text(cx, 1120, 'Start', { fontFamily: FONT, fontSize: '70px', color: '#4a2f1a' }).setOrigin(0.5);
    btn.on('pointerover', () => btn.setFillStyle(0xffe9bd));
    btn.on('pointerout', () => btn.setFillStyle(0xfff4e0));
    btn.on('pointerdown', () => this.scene.start('Create'));
  }
}
