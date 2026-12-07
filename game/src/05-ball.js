// GARUDA KICKOFF — 05-ball.js: ball physics, Magnus curve, bounces, goal detection, trails.

import * as THREE from 'three';
import { PITCH, MATCH } from './01-config.js';

export const BALL_R = 0.27;

export const ball = {
  x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0,
  spin: 0, owner: null, lastTouch: null, looseT: 0, squash: 0,
  golden: false, mesh: null, shadow: null, trail: null, trailPts: [],
  dots: null,
};

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#10151c';
  const patches = [[32, 32], [96, 64], [160, 28], [224, 70], [64, 100], [190, 104], [128, 12], [10, 84]];
  for (const [x, y] of patches) {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * 15, py = y + Math.sin(a) * 15;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  }
  g.strokeStyle = '#c8d2dc'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 128); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildBall(scene) {
  ball.mesh = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 24, 18),
    new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }),
  );
  ball.mesh.castShadow = true;
  scene.add(ball.mesh);
  // Blob shadow keeps the ball findable even when it is airborne.
  ball.shadow = new THREE.Mesh(
    new THREE.CircleGeometry(BALL_R * 1.15, 20),
    new THREE.MeshBasicMaterial({ color: 0x06280f, transparent: true, opacity: 0.4 }),
  );
  ball.shadow.rotation.x = -Math.PI / 2;
  ball.shadow.position.y = 0.02;
  scene.add(ball.shadow);
  // Golden momentum trail (line of fading points).
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3));
  ball.trail = new THREE.Points(trailGeo, new THREE.PointsMaterial({
    color: 0xffc93e, size: 0.42, transparent: true, opacity: 0.9, depthWrite: false,
  }));
  ball.trail.visible = false;
  scene.add(ball.trail);
  // Trajectory prediction dots while a shot charges.
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3));
  ball.dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({
    color: 0xffc93e, size: 0.55, transparent: true, opacity: 1, depthWrite: false,
  }));
  ball.dots.visible = false;
  scene.add(ball.dots);
  return ball;
}

export function placeBall(x, z) {
  ball.x = x; ball.z = z; ball.y = BALL_R;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.spin = 0; ball.owner = null; ball.golden = false; ball.squash = 0;
  ball.trailPts = [];
  syncBallMesh(0);
}

export function kickBall(vx, vy, vz, spin, golden = false) {
  ball.vx = vx; ball.vy = vy; ball.vz = vz;
  ball.spin = spin;
  ball.owner = null;
  ball.golden = golden;
  ball.looseT = 0;
  ball.trailPts = [];
}

// Simulates the flight path for the trajectory dots (same integrator).
export function predictPath(vx, vy, vz, spin, steps = 26, dt = 0.07) {
  const pts = [];
  let x = ball.x, y = ball.y, z = ball.z;
  let cvx = vx, cvy = vy, cvz = vz;
  for (let i = 0; i < steps; i++) {
    const sp = Math.hypot(cvx, cvz) || 1;
    const mx = (-cvz / sp) * spin * 2.6, mz = (cvx / sp) * spin * 2.6;
    cvx += mx * dt; cvz += mz * dt;
    cvy -= MATCH.gravity * dt;
    x += cvx * dt; y += cvy * dt; z += cvz * dt;
    if (y < BALL_R) { y = BALL_R; cvy = 0; }
    pts.push([x, y, z]);
    if (Math.abs(x) > PITCH.length / 2 + 0.4 || Math.abs(z) > PITCH.width / 2) break;
  }
  return pts;
}

export function showTrajectory(vx, vy, vz, spin) {
  const pts = predictPath(vx, vy, vz, spin);
  const attr = ball.dots.geometry.attributes.position;
  for (let i = 0; i < 26; i++) {
    const p = pts[Math.min(i, pts.length - 1)] || [ball.x, -5, ball.z];
    attr.setXYZ(i, p[0], i < pts.length ? p[1] : -5, p[2]);
  }
  attr.needsUpdate = true;
  ball.dots.visible = true;
}

export function hideTrajectory() { ball.dots.visible = false; }

// Advances the ball one step. Returns an event string or null:
// 'goal-left' | 'goal-right' | 'out-side' | 'out-end-left' | 'out-end-right'
// | 'post' | 'bar'
export function stepBall(dt) {
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.dirX * 0.75;
    ball.z = o.z + o.dirZ * 0.75;
    ball.y = BALL_R;
    ball.vx = o.vx; ball.vz = o.vz; ball.vy = 0;
    syncBallMesh(dt);
    return null;
  }
  ball.looseT += dt;
  const sp = Math.hypot(ball.vx, ball.vz);
  if (sp > 0.1 && Math.abs(ball.spin) > 0.01) {
    // Magnus effect: lateral acceleration perpendicular to travel.
    ball.vx += (-ball.vz / sp) * ball.spin * 2.6 * dt;
    ball.vz += (ball.vx / sp) * ball.spin * 2.6 * dt;
  }
  ball.vy -= MATCH.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.y <= BALL_R) {
    ball.y = BALL_R;
    // Rain (set by render via window.__GK_WEATHER): ball skids, bounce dies.
    const rain = typeof window !== 'undefined' && window.__GK_WEATHER === 'rain';
    if (ball.vy < -1.6) { ball.vy = -ball.vy * (rain ? 0.28 : 0.45); ball.squash = 1; } else ball.vy = 0;
    const decay = Math.exp(-MATCH.ballFriction * (rain ? 0.78 : 1) * dt);
    ball.vx *= decay; ball.vz *= decay;
    ball.spin *= Math.exp(-0.8 * dt);
  }
  // Goal posts and bar.
  const L = PITCH.length / 2, hw = PITCH.goalWidth / 2;
  let event = null;
  for (const s of [-1, 1]) {
    const gx = s * L;
    if (Math.abs(ball.x - gx) < 0.45) {
      for (const pz of [-hw, hw]) {
        if (Math.abs(ball.z - pz) < 0.32 && ball.y < PITCH.goalHeight + 0.2) {
          ball.vx = -ball.vx * 0.55;
          ball.x = gx - s * 0.5;
          ball.squash = 1;
          event = 'post';
        }
      }
      if (Math.abs(ball.y - PITCH.goalHeight) < 0.3 && Math.abs(ball.z) < hw) {
        ball.vy = -Math.abs(ball.vy) * 0.5;
        ball.vx = -ball.vx * 0.4;
        ball.squash = 1;
        event = 'bar';
      }
    }
    // Goal: crosses the line inside the mouth, under the bar.
    if (s < 0 && ball.x < -L && Math.abs(ball.z) < hw && ball.y < PITCH.goalHeight) event = 'goal-left';
    if (s > 0 && ball.x > L && Math.abs(ball.z) < hw && ball.y < PITCH.goalHeight) event = 'goal-right';
  }
  if (!event) {
    if (Math.abs(ball.z) > PITCH.width / 2 + 0.3) event = 'out-side';
    else if (ball.x < -L - 0.3) event = 'out-end-left';
    else if (ball.x > L + 0.3) event = 'out-end-right';
  }
  syncBallMesh(dt);
  return event;
}

export function syncBallMesh(dt) {
  if (!ball.mesh) return;
  ball.mesh.position.set(ball.x, ball.y, ball.z);
  // Impact squash: flattened briefly after a hard bounce or woodwork hit.
  ball.squash = Math.max(0, ball.squash - dt * 6);
  const sq = ball.squash;
  ball.mesh.scale.set(1 + 0.12 * sq, 1 - 0.25 * sq, 1 + 0.12 * sq);
  const sp = Math.hypot(ball.vx, ball.vz);
  if (sp > 0.05) {
    ball.mesh.rotateOnWorldAxis(new THREE.Vector3(ball.vz / sp, 0, -ball.vx / sp), (sp * dt) / BALL_R);
  }
  ball.shadow.position.set(ball.x, 0.02, ball.z);
  const hScale = Math.max(0.4, 1 - (ball.y - BALL_R) * 0.08);
  ball.shadow.scale.set(hScale, hScale, 1);
  // Trail bookkeeping: golden momentum shots trail gold; any other ball
  // travelling faster than 16 m/s leaves a faint white speed trail.
  const fast = !ball.golden && sp > 16;
  if ((ball.golden && sp > 3) || fast) {
    ball.trail.material.color.setHex(ball.golden ? 0xffc93e : 0xffffff);
    ball.trail.material.opacity = ball.golden ? 0.9 : 0.35;
    ball.trail.material.size = ball.golden ? 0.42 : 0.3;
    ball.trailPts.unshift([ball.x, ball.y, ball.z]);
    if (ball.trailPts.length > 40) ball.trailPts.pop();
  } else if (ball.trailPts.length) {
    ball.trailPts.pop();
  }
  const attr = ball.trail.geometry.attributes.position;
  for (let i = 0; i < 40; i++) {
    const p = ball.trailPts[Math.min(i, Math.max(0, ball.trailPts.length - 1))] || [ball.x, -5, ball.z];
    attr.setXYZ(i, p[0], p[1], p[2]);
  }
  attr.needsUpdate = true;
  ball.trail.visible = ball.trailPts.length > 2;
}

export function ballSpeed() { return Math.hypot(ball.vx, ball.vz); }
