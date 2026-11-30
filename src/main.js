import { GW, GH, state, bus } from './state.js';
import { makeAllTextures } from './art.js';
import { makeExtraTextures } from './art2.js';
import TitleScene from './scenes/TitleScene.js';
import CreateScene from './scenes/CreateScene.js';
import WorldScene from './scenes/WorldScene.js';
import UIScene from './scenes/UIScene.js';

class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    makeAllTextures(this);
    makeExtraTextures(this);
    this.scene.start('Title');
  }
}

// Make sure the pixel font is ready before any text is drawn
try {
  await document.fonts.load('400 32px "VT323"');
} catch (e) { /* fall back to system fonts */ }

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GW,
  height: GH,
  backgroundColor: '#1d2433',
  // We do our own pixel snapping (quarter-pixel steps, see WorldScene) and set NEAREST filtering per texture.
  pixelArt: false,
  antialias: false,
  roundPixels: false,
  input: { activePointers: 3 },
  dom: { createContainer: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TitleScene, CreateScene, WorldScene, UIScene],
});

window.__game = game;
window.__state = state;
window.__bus = bus;
