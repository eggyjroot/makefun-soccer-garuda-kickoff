// GARUDA KICKOFF: Nusantara Cup — 01-config.js
// Static configuration: pitch dimensions, team kits, formations, cup clubs,
// difficulty ladder, match timing and the seeded RNG used by shot staging.
// Everything in this module is data; no behaviour lives here.

export const PITCH = {
  length: 64,          // metres, goal line to goal line (x axis)
  width: 42,           // metres, touchline to touchline (z axis)
  goalWidth: 7.32,     // regulation goal mouth
  goalHeight: 2.44,
  boxDepth: 12,        // penalty box depth from each goal line
  boxWidth: 26,
  spotDist: 8,         // penalty spot distance from goal line
  circleR: 6.5,        // centre circle radius
};

export const TEAMS = {
  garuda: {
    id: 'garuda', name: 'GARUDA', short: 'GAR',
    shirt: 0xf2b83b, trim: 0x0e8a96, shorts: 0x083b46, socks: 0x0e8a96,
    keeper: 0xe548d8, formation: '2-3-1',
  },
  rival: {
    id: 'rival', name: 'RIVAL', short: 'RIV',
    shirt: 0xb91c2e, trim: 0xf5f0e6, shorts: 0x2b0a0e, socks: 0xf5f0e6,
    keeper: 0x7c3aed, formation: '3-2-1',
  },
};

// 7v7 formations: six outfield anchors (x: -1 own goal .. +1 attack, z: -1..1)
// plus the goalkeeper. Anchors are mirrored for the team defending +x.
export const FORMATIONS = {
  '2-3-1': [
    { role: 'GK', x: -0.97, z: 0.00 },
    { role: 'DF', x: -0.62, z: -0.38 },
    { role: 'DF', x: -0.62, z: 0.38 },
    { role: 'MF', x: -0.18, z: -0.55 },
    { role: 'MF', x: -0.10, z: 0.00 },
    { role: 'MF', x: -0.18, z: 0.55 },
    { role: 'FW', x: 0.38, z: 0.00 },
  ],
  '3-2-1': [
    { role: 'GK', x: -0.97, z: 0.00 },
    { role: 'DF', x: -0.66, z: -0.52 },
    { role: 'DF', x: -0.70, z: 0.00 },
    { role: 'DF', x: -0.66, z: 0.52 },
    { role: 'MF', x: -0.22, z: -0.34 },
    { role: 'MF', x: -0.22, z: 0.34 },
    { role: 'FW', x: 0.36, z: 0.00 },
  ],
};

export const PLAYER_NAMES = {
  garuda: ['Arka', 'Bimo', 'Candra', 'Dewa', 'Eko', 'Fajar', 'Gilang'],
  rival: ['Raka', 'Seno', 'Tegar', 'Umar', 'Vino', 'Wira', 'Yoga'],
};

// Nusantara Cup: eight original clubs, seeded so the player's path escalates.
export const CUP_CLUBS = [
  { name: 'Garuda Nusantara', short: 'GAR', skill: 0.50, color: 0x0e8a96 },
  { name: 'Kala Krakatau', short: 'KRA', skill: 0.55, color: 0xe25822 },
  { name: 'Borneo Hornbills', short: 'BOR', skill: 0.60, color: 0x2e7d32 },
  { name: 'Celebes Sailors', short: 'CEL', skill: 0.66, color: 0x1565c0 },
  { name: 'Bali Barongs', short: 'BAL', skill: 0.72, color: 0x8e24aa },
  { name: 'Sumatra Tigers', short: 'SUM', skill: 0.78, color: 0xef6c00 },
  { name: 'Java Jaguars', short: 'JAV', skill: 0.85, color: 0x37474f },
  { name: 'Papua Peaks', short: 'PAP', skill: 0.92, color: 0x6d4c41 },
];

// Difficulty knobs per cup stage (0 = quarter-final .. 2 = final).
export const DIFFICULTY = [
  { speed: 1.00, press: 0.55, gkDelayMs: 320, gkError: 0.55, shotAcc: 0.55, label: 'QUARTER-FINAL' },
  { speed: 1.07, press: 0.72, gkDelayMs: 250, gkError: 0.42, shotAcc: 0.66, label: 'SEMI-FINAL' },
  { speed: 1.14, press: 0.88, gkDelayMs: 185, gkError: 0.30, shotAcc: 0.78, label: 'FINAL' },
];

export const MATCH = {
  halfOptions: [60, 90, 120],   // seconds per half, chosen in the menu
  defaultHalf: 90,
  playerSpeed: 6.4,             // m/s jogging
  sprintSpeed: 9.2,             // m/s sprinting (drains stamina)
  cpuSpeed: 6.1,
  ballFriction: 0.55,           // exponential decay per second on grass
  gravity: 9.8,
  staminaDrain: 0.16,           // per second of sprint
  staminaRegen: 0.05,
  tackleRange: 1.5,
  passSpeed: 13,
  throughSpeed: 16,
  shotMaxSpeed: 27,
  momentumGain: 0.09,           // per attacking action
};

export const WEATHERS = ['dusk', 'day', 'rain'];

// Deterministic RNG (mulberry32) so ?shot= staging renders identically.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }
