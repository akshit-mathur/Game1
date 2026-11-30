// Shared constants and state between scenes.
// Game canvas is 720x1280 (portrait). The world camera zooms x4, so one pixel-art pixel = 4 canvas pixels.
export const GW = 720;
export const GH = 1280;
export const ZOOM = 4;

// Joystick output, -1..1, written by UIScene and read by WorldScene.
export const input = { x: 0, y: 0 };

export const VALUES = ['honesty', 'loyalty', 'fairness', 'compassion', 'selfInterest'];
export const VALUE_NAMES = { honesty: 'Honesty', loyalty: 'Loyalty', fairness: 'Fairness', compassion: 'Compassion', selfInterest: 'Self-interest' };

const fresh = () => ({
  minutes: 7 * 60 + 30, // in-game clock, minutes since midnight
  day: 1,               // 1..6 in v1 (2 months x 3 days)
  dialogOpen: false,
  coins: 10,
  hasBike: false,       // given by Mira
  riding: false,
  map: 'home',
  values: { honesty: 0, loyalty: 0, fairness: 0, compassion: 0, selfInterest: 0 },
  trust: {},            // npc -> number
  tags: {},             // npc -> { tag: dayRemembered }
  said: {},             // reactions already delivered
  pending: [],          // gossip on its way: { npc, tag, day }
  log: [],              // every meaningful choice: { day, key, id }
  choices: {},          // dilemma key -> option id
  flags: {},
  inv: { seeds: 0, turnip: 0, fish: 0, fishValue: 0 },
  plots: Array.from({ length: 6 }, () => ({ t: null })),
  parcel: null,
  surgeDay: 0, surgeDone: false, surgeWarned: false,
  journalLast: -9, journalSnap: null,
  lastPip: null,
  ended: false,
});

export const state = { pet: 'dog', look: 'boy', name: 'Kai', ...fresh() };

// Reset everything for a new run (keeps nothing; the create screen sets name / look / pet afterwards)
export function newGame() { Object.assign(state, fresh()); }

export const monthOf = (day) => Math.floor((day - 1) / 3) + 1;
export const dayInMonth = (day) => ((day - 1) % 3) + 1;
export const absMin = () => (state.day - 1) * 1440 + state.minutes;

// Simple event bus: 'dialogue', 'actionA', 'actionB', 'hint', 'toast', 'fish', 'journal', 'ending', 'newday'
export const bus = new Phaser.Events.EventEmitter();
