// Shared constants and state between scenes.
// Game canvas is 720x1280 (portrait). The world camera zooms x4, so one pixel-art pixel = 4 canvas pixels.
export const GW = 720;
export const GH = 1280;
export const ZOOM = 4;

// Joystick output, -1..1, written by UIScene and read by WorldScene.
export const input = { x: 0, y: 0 };

export const state = {
  minutes: 7 * 60 + 30, // in-game clock, minutes since midnight
  day: 1,
  dialogOpen: false,
  coins: 0,
  pet: 'dog',
  look: 'boy',      // 'boy' | 'girl'
  name: 'Kai',
  hasBike: false,   // unlocked by talking to Mira
  riding: false,
};

// Simple event bus: 'dialogue', 'actionA', 'actionB', 'hint', 'toast'
export const bus = new Phaser.Events.EventEmitter();
