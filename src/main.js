import { GW, GH } from './state.js';
import { makeAllTextures } from './art.js';
import TitleScene from './scenes/TitleScene.js';
import WorldScene from './scenes/WorldScene.js';
import UIScene from './scenes/UIScene.js';

class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    makeAllTextures(this);
    this.scene.start('Title');
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GW,
  height: GH,
  backgroundColor: '#1d2433',
  pixelArt: true,
  roundPixels: true,
  input: { activePointers: 3 },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TitleScene, WorldScene, UIScene],
});
