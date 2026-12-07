// GARUDA KICKOFF — 07-input.js
// Player controls: WASD/arrows movement, Shift sprint, J pass, K through
// ball, hold L to charge a shot (power + curve, trajectory dots), U lob,
// Space slide tackle / press, Q switch player, mouse drag aiming for the
// Penalty Duel, and touch joystick + action buttons for small screens.

import { PITCH, MATCH, clamp } from './01-config.js';
import { ball, showTrajectory, hideTrajectory, predictPath } from './05-ball.js';
import { G, hooks, activePlayer, autoSwitch, switchTo, duelShoot, duelDive, say } from './08-match.js';
import { moveToward, laneBlocked } from './06-ai.js';
import { initAudio } from './02-audio.js';

export const keys = {};
export const touch = { active: false, dx: 0, dz: 0, sprint: false };
let chargeStart = null;
let dragStart = null;
let dragPath = [];

export function shotVector(p, power, curve) {
  const gx = PITCH.length / 2;
  const aimZ = clamp(p.z * 0.35 + curve * 2.2, -3.4, 3.4);
  const golden = G.momentum >= 0.99;
  const speed = 12 + power * (MATCH.shotMaxSpeed - 12) + (golden ? 3 : 0);
  const dist = Math.hypot(gx - ball.x, aimZ - ball.z);
  const flightT = Math.max(0.25, dist / speed);
  const vy = clamp(0.5 * MATCH.gravity * flightT * (0.35 + power * 0.5), 1.2, 7.5);
  const dx = gx - ball.x, dz = aimZ - ball.z;
  const d = Math.hypot(dx, dz) || 1;
  return { vx: (dx / d) * speed, vy, vz: (dz / d) * speed, aimZ, spin: curve * 1.6 };
}

function bestPassTarget(p, through) {
  const mates = G.players.filter((q) => q.team === 'garuda' && q !== p && q.role !== 'GK' && !q.sentOff);
  if (!mates.length) return null;
  const opponents = G.players.filter((q) => q.team === 'rival' && !q.sentOff);
  const aim = inputVector();
  return mates
    .map((m) => {
      const dx = m.x - p.x, dz = m.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const align = (dx / d) * aim.x + (dz / d) * aim.z;
      const blocked = laneBlocked(p.x, p.z, m.x, m.z, opponents) ? 2.2 : 0;
      const fwd = through ? (m.x - p.x) * 0.06 : 0;
      return { m, score: align * 2.4 + fwd - blocked - d * 0.015 };
    })
    .sort((a, b) => b.score - a.score)[0].m;
}

export function inputVector() {
  let x = 0, z = 0;
  if (keys['arrowleft'] || keys['a']) x -= 1;
  if (keys['arrowright'] || keys['d']) x += 1;
  if (keys['arrowup'] || keys['w']) z -= 1;
  if (keys['arrowdown'] || keys['s']) z += 1;
  if (touch.active) { x += touch.dx; z += touch.dz; }
  const d = Math.hypot(x, z);
  if (d > 1) { x /= d; z /= d; }
  return { x, z };
}

function onKeyDown(e) {
  const k = e.key.toLowerCase();
  keys[k] = true;
  initAudio();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  // Celebration picker during the goal state: 1 knee slide, 2 arms wide, 3 jump spin.
  if (G.state === 'goal' && ['1', '2', '3'].includes(k)) {
    G.celebStyle = Number(k) - 1;
    if (G.lastScorer) G.lastScorer.celebStyle = G.celebStyle;
    say(['The knee slide!', 'Arms spread wide to the crowd!', 'A spinning jump celebration!'][G.celebStyle]);
    return;
  }
  const p = activePlayer();
  if (!p || G.shotMode) return;
  if (G.state === 'play' || G.state === 'freekick') {
    if (k === 'j' && ball.owner === p) hooks.onPass(p, bestPassTarget(p, false), false);
    if (k === 'k' && ball.owner === p) hooks.onPass(p, bestPassTarget(p, true), true);
    if (k === 'u' && ball.owner === p) hooks.onLob(p);
    if (k === 'l' && ball.owner === p && !G.charge.active) {
      G.charge.active = true;
      G.charge.power = 0;
      chargeStart = performance.now();
    }
    if (k === ' ') {
      if (ball.owner && ball.owner.team !== 'garuda') hooks.onTackle(p);
      else if (!ball.owner) moveToward(p, ball.x, ball.z, MATCH.sprintSpeed, 0.016);
    }
    if (k === 'q') {
      const mates = G.players.filter((q) => q.team === 'garuda' && q.role !== 'GK' && !q.sentOff)
        .sort((a, b) => Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z));
      const idx = mates.findIndex((m) => m.id === G.activeId);
      switchTo(mates[(idx + 1) % mates.length]);
    }
    if (k === 'enter' && G.state === 'freekick') {
      const v = shotVector(p, 0.72, 0.25);
      hooks.onShoot(p, 0.72, 0.25, v.aimZ);
      G.state = 'play';
    }
  }
}

function onKeyUp(e) {
  const k = e.key.toLowerCase();
  keys[k] = false;
  const p = activePlayer();
  if (k === 'l' && G.charge.active && p && ball.owner === p) {
    const v = shotVector(p, G.charge.power, G.charge.curve);
    hooks.onShoot(p, G.charge.power, G.charge.curve, v.aimZ);
    if (G.state === 'freekick') G.state = 'play';
  }
  if (k === 'l') { G.charge.active = false; hideTrajectory(); }
}

// Per-frame control of the active player.
export function updateControl(dt) {
  const p = activePlayer();
  if (!p || G.shotMode) return;
  if (G.state !== 'play' && G.state !== 'freekick') return;
  const v = inputVector();
  const sprinting = (keys['shift'] || touch.sprint) && p.stamina > 0.05;
  const speed = sprinting ? MATCH.sprintSpeed : MATCH.playerSpeed;
  if (G.state === 'freekick') {
    // Aim the free kick with left/right; the shooter stays planted.
    p.dirX = 1;
    p.dirZ = clamp(p.dirZ + v.z * dt * 1.4, -0.6, 0.6);
    p.vx = 0; p.vz = 0; p.speed = 0;
  } else if (v.x !== 0 || v.z !== 0) {
    moveToward(p, p.x + v.x * 4, p.z + v.z * 4, speed, dt);
  } else {
    p.vx *= 0.75; p.vz *= 0.75;
    p.speed = Math.hypot(p.vx, p.vz);
  }
  // Shot charging: power rises, curve follows lateral input.
  if (G.charge.active && ball.owner === p) {
    G.charge.power = clamp((performance.now() - chargeStart) / 900, 0.08, 1);
    G.charge.curve = clamp(v.z * 0.9 + p.dirZ * 0.4, -1, 1);
    const sv = shotVector(p, G.charge.power, G.charge.curve);
    showTrajectory(sv.vx, sv.vy, sv.vz, sv.spin);
  } else if (G.charge.active) {
    G.charge.active = false;
    hideTrajectory();
  }
}

// Mouse: duel aiming (drag), keeper dive zones (click), menu clicks pass through.
function onPointerDown(e) {
  initAudio();
  if (G.shotMode) return;
  if (G.state === 'duel') {
    dragStart = { x: e.clientX, y: e.clientY };
    dragPath = [{ x: e.clientX, y: e.clientY }];
  } else if (G.state === 'duel-keep') {
    const rect = document.body.getBoundingClientRect();
    const nx = (e.clientX / rect.width) * 2 - 1;
    const ny = 1 - (e.clientY / rect.height);
    duelDive(clamp(nx * 3.4, -3.4, 3.4), clamp(ny * 2.4, 0.2, 2.4));
  }
}

function onPointerMove(e) {
  if (!dragStart || G.state !== 'duel' || !G.duel) return;
  dragPath.push({ x: e.clientX, y: e.clientY });
  const dx = e.clientX - dragStart.x;
  const dy = dragStart.y - e.clientY;
  const power = clamp(Math.hypot(dx, dy) / 260, 0.1, 1);
  G.duel.power = power;
  G.duel.aimX = clamp(dx / 90, -3.4, 3.4);
  G.duel.aimY = clamp(0.5 + dy / 110, 0.3, 2.4);
  const pts = predictPath(14 + power * 12, 3, G.duel.aimX * 2, 0);
  showTrajectory(14 + power * 12, 3.2, G.duel.aimX * 2.2, 0);
  void pts;
}

function onPointerUp(e) {
  if (!dragStart || G.state !== 'duel' || !G.duel) { dragStart = null; return; }
  const d = G.duel;
  // Curve from drag curvature: deviation of the mid-path from the straight line.
  let curve = 0;
  if (dragPath.length > 3) {
    const mid = dragPath[Math.floor(dragPath.length / 2)];
    const straightX = (dragStart.x + e.clientX) / 2;
    curve = clamp((mid.x - straightX) / 60, -1, 1);
  }
  hideTrajectory();
  duelShoot(d.aimX, d.aimY, Math.max(0.25, d.power), curve);
  dragStart = null;
  dragPath = [];
}

export function bindInput(canvas) {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  // Touch buttons (also clickable with the mouse).
  const bindBtn = (id, down, up) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); initAudio(); down(); });
    if (up) el.addEventListener('pointerup', up);
  };
  bindBtn('btn-pass', () => { const p = activePlayer(); if (p && ball.owner === p) hooks.onPass(p, bestPassTarget(p, false), false); });
  bindBtn('btn-through', () => { const p = activePlayer(); if (p && ball.owner === p) hooks.onPass(p, bestPassTarget(p, true), true); });
  bindBtn('btn-shoot',
    () => { const p = activePlayer(); if (p && ball.owner === p) { G.charge.active = true; chargeStart = performance.now(); } },
    () => { const p = activePlayer(); if (p && G.charge.active && ball.owner === p) { const v = shotVector(p, G.charge.power, G.charge.curve); hooks.onShoot(p, G.charge.power, G.charge.curve, v.aimZ); } G.charge.active = false; hideTrajectory(); });
  bindBtn('btn-tackle', () => { const p = activePlayer(); if (p && ball.owner && ball.owner.team !== 'garuda') hooks.onTackle(p); });
  bindBtn('btn-switch', () => autoSwitch());
  // Virtual joystick.
  const joy = document.getElementById('joystick');
  const knob = document.getElementById('joy-knob');
  if (joy && knob) {
    let joyId = null;
    joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; touch.active = true; });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyId) return;
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2), dz = (e.clientY - cy) / (r.height / 2);
      const d = Math.hypot(dx, dz);
      if (d > 1) { dx /= d; dz /= d; }
      touch.dx = dx; touch.dz = dz;
      touch.sprint = d > 0.85;
      knob.style.transform = `translate(${dx * 26}px, ${dz * 26}px)`;
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerId !== joyId) return;
      joyId = null; touch.active = false; touch.dx = 0; touch.dz = 0; touch.sprint = false;
      knob.style.transform = 'translate(0px, 0px)';
    });
  }
  say('Use WASD to move. Hold L to charge a shot!');
}
