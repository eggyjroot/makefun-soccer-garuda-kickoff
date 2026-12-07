// GARUDA KICKOFF — 03-world.js
// The 3D stadium: striped procedural pitch with painted lines, two goals with
// nets, tiered stands, an instanced crowd that waves on goals, floodlight
// pylons with glow sprites, advertising boards and the dusk/day/rain skies.
// Everything is generated in code; no external assets are loaded.

import * as THREE from 'three';
import { PITCH, makeRng } from './01-config.js';

export const world = {
  group: null, crowd: null, crowdBase: [], crowdWave: 0,
  floodGlows: [], rain: null, sky: null,
};

function pitchTexture() {
  const W = 1024, H = 656;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const sx = W / PITCH.length, sz = H / PITCH.width;
  const X = (x) => (x + PITCH.length / 2) * sx;
  const Z = (z) => (z + PITCH.width / 2) * sz;
  // Mowing stripes along the length.
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#2f9e44' : '#37b24d';
    g.fillRect((W / 12) * i, 0, W / 12 + 1, H);
  }
  // Subtle wear patches so the grass does not read as flat colour.
  const rng = makeRng(77);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${20 + rng() * 40 | 0},${90 + rng() * 50 | 0},30,${0.05 + rng() * 0.08})`;
    g.beginPath();
    g.ellipse(rng() * W, rng() * H, 8 + rng() * 30, 5 + rng() * 14, rng() * 3, 0, 7);
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 3;
  const L = PITCH.length / 2, B = PITCH.width / 2;
  g.strokeRect(X(-L), Z(-B), PITCH.length * sx, PITCH.width * sz);
  g.beginPath(); g.moveTo(X(0), Z(-B)); g.lineTo(X(0), Z(B)); g.stroke();
  g.beginPath(); g.arc(X(0), Z(0), PITCH.circleR * sx, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(X(0), Z(0), 4, 0, 7); g.fill();
  for (const s of [-1, 1]) {
    const gx = s * L;
    const boxX = s < 0 ? X(gx) : X(gx - PITCH.boxDepth);
    g.strokeRect(boxX, Z(-PITCH.boxWidth / 2), PITCH.boxDepth * sx, PITCH.boxWidth * sz);
    const sixX = s < 0 ? X(gx) : X(gx - 4.5);
    g.strokeRect(sixX, Z(-7), 4.5 * sx, 14 * sz);
    g.beginPath(); g.arc(X(gx - s * PITCH.spotDist), Z(0), 4, 0, 7); g.fill();
    g.beginPath();
    g.arc(X(gx - s * PITCH.spotDist), Z(0), 5.5 * sx, s < 0 ? -0.95 : Math.PI - 0.95, s < 0 ? 0.95 : Math.PI + 0.95);
    g.stroke();
    // Corner arcs.
    for (const cz of [-B, B]) {
      g.beginPath();
      g.arc(X(gx), Z(cz), 1.2 * sx, 0, Math.PI * 2);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGoal(sign) {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
  const r = 0.09, hw = PITCH.goalWidth / 2, h = PITCH.goalHeight;
  const postGeo = new THREE.CylinderGeometry(r, r, h, 10);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(postGeo, postMat);
    p.position.set(0, h / 2, s * hw);
    p.castShadow = true;
    group.add(p);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, PITCH.goalWidth + 0.2, 10), postMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, h, 0);
  bar.castShadow = true;
  group.add(bar);
  // Net: line segments forming the back box.
  const depth = 1.6;
  const pts = [];
  const back = -sign * depth;
  for (let i = 0; i <= 7; i++) {
    const z = -hw + (PITCH.goalWidth * i) / 7;
    pts.push(new THREE.Vector3(back, 0, z), new THREE.Vector3(back, h * 0.82, z));
    pts.push(new THREE.Vector3(0, h, z), new THREE.Vector3(back, h * 0.82, z));
  }
  for (let i = 0; i <= 4; i++) {
    const y = (h * 0.82 * i) / 4;
    pts.push(new THREE.Vector3(back, y, -hw), new THREE.Vector3(back, y, hw));
  }
  for (const s of [-1, 1]) {
    pts.push(new THREE.Vector3(0, 0, s * hw), new THREE.Vector3(back, 0, s * hw));
    pts.push(new THREE.Vector3(0, h, s * hw), new THREE.Vector3(back, h * 0.82, s * hw));
  }
  const netGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const net = new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.5 }));
  group.add(net);
  group.position.x = sign * (PITCH.length / 2);
  return group;
}

function buildStands(rng) {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.9 });
  const L = PITCH.length / 2 + 7, B = PITCH.width / 2 + 7;
  // Four tiered banks.
  const banks = [
    { x: 0, z: -B - 4, w: L * 2 + 16, d: 9, rot: 0 },
    { x: 0, z: B + 4, w: L * 2 + 16, d: 9, rot: 0 },
    { x: -L - 4, z: 0, w: 9, d: B * 2 + 8, rot: 0 },
    { x: L + 4, z: 0, w: 9, d: B * 2 + 8, rot: 0 },
  ];
  for (const b of banks) {
    for (let tier = 0; tier < 3; tier++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 1.6, b.d), concrete);
      m.position.set(b.x, 1.2 + tier * 1.7, b.z);
      m.scale.set(1 - tier * 0.03, 1, 1 - tier * 0.05);
      group.add(m);
    }
  }
  // Instanced crowd: thousands of small coloured figures on the tiers.
  const COUNT = 4200;
  const geo = new THREE.BoxGeometry(0.52, 0.85, 0.42);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const crowd = new THREE.InstancedMesh(geo, mat, COUNT);
  const palette = [0xf2b83b, 0x0e8a96, 0xb91c2e, 0xf5f0e6, 0x1565c0, 0xef6c00, 0x8e24aa, 0x2e7d32];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  world.crowdBase = [];
  for (let i = 0; i < COUNT; i++) {
    const bank = banks[i % 4];
    const tier = Math.floor(rng() * 3);
    const x = bank.x + (rng() - 0.5) * (bank.w - 2);
    const z = bank.z + (rng() - 0.5) * (bank.d - 2);
    const y = 2.3 + tier * 1.7;
    dummy.position.set(x, y, z);
    dummy.rotation.y = rng() * Math.PI;
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    color.setHex(palette[Math.floor(rng() * palette.length)]);
    color.offsetHSL(0, 0, (rng() - 0.5) * 0.12);
    crowd.setColorAt(i, color);
    world.crowdBase.push({ x, y, z, phase: rng() * Math.PI * 2 });
  }
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  world.crowd = crowd;
  group.add(crowd);
  return group;
}

function buildBoards() {
  const group = new THREE.Group();
  const words = ['GARUDA KICKOFF', 'NUSANTARA CUP', 'MOMENTUM WAVE', 'GARUDA KICKOFF', 'NUSANTARA CUP', 'MOMENTUM WAVE'];
  const B = PITCH.width / 2 + 2.2, L = PITCH.length / 2 + 2.2;
  words.forEach((word, i) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = i % 2 ? '#083b46' : '#7a1020';
    g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#f2b83b';
    g.font = 'bold 34px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(word, 256, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(13, 1.1, 0.3),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    const side = i < 3 ? -1 : 1;
    m.position.set(-26 + (i % 3) * 26, 0.55, side * B);
    if (side > 0) m.rotation.y = Math.PI;
    group.add(m);
  });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, 16),
      new THREE.MeshStandardMaterial({ color: s < 0 ? 0x083b46 : 0x7a1020 }));
    m.position.set(s * L, 0.55, 0);
    group.add(m);
  }
  return group;
}

function buildFloodlights() {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22282f, roughness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,246,200,0.9)');
    grad.addColorStop(0.4, 'rgba(255,240,180,0.35)');
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (PITCH.length / 2 + 21), z = sz * (PITCH.width / 2 + 18);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 17, 8), poleMat);
    pole.position.set(x, 8.5, z);
    group.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.4), headMat);
    head.position.set(x, 17.4, z);
    head.lookAt(0, 0, 0);
    group.add(head);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.6, depthWrite: false }));
    glow.scale.set(7, 7, 1);
    glow.position.set(x, 17.4, z);
    world.floodGlows.push(glow);
    group.add(glow);
  }
  return group;
}

export function buildWorld(scene, weather = 'dusk') {
  const group = new THREE.Group();
  world.group = group;
  const rng = makeRng(1234);
  // Surround apron + pitch.
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 26, PITCH.width + 26),
    new THREE.MeshStandardMaterial({ color: 0x1d5c2e, roughness: 1 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length, PITCH.width),
    new THREE.MeshStandardMaterial({ map: pitchTexture(), roughness: 0.95 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  group.add(pitch);
  group.add(buildGoal(-1));
  group.add(buildGoal(1));
  group.add(buildStands(rng));
  group.add(buildBoards());
  group.add(buildFloodlights());
  // Corner flags.
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xf2b83b, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6),
      new THREE.MeshStandardMaterial({ color: 0xffffff }));
    pole.position.set(sx * PITCH.length / 2, 0.8, sz * PITCH.width / 2);
    group.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), flagMat);
    flag.position.set(sx * PITCH.length / 2 + 0.26, 1.42, sz * PITCH.width / 2);
    group.add(flag);
  }
  // Rain points (visible only in rain weather).
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    rainPos[i * 3] = (rng() - 0.5) * 110;
    rainPos[i * 3 + 1] = rng() * 26;
    rainPos[i * 3 + 2] = (rng() - 0.5) * 80;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  world.rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbfd9e8, size: 0.14, transparent: true, opacity: 0.7 }));
  world.rain.visible = weather === 'rain';
  group.add(world.rain);
  setWeather(scene, weather);
  scene.add(group);
  return group;
}

export function setWeather(scene, weather) {
  if (weather === 'day') {
    scene.background = new THREE.Color(0x87bfe8);
    scene.fog = new THREE.Fog(0x9fc8ea, 90, 220);
  } else if (weather === 'rain') {
    scene.background = new THREE.Color(0x4a5a68);
    scene.fog = new THREE.Fog(0x55636f, 60, 170);
  } else {
    scene.background = new THREE.Color(0x2a3550);
    scene.fog = new THREE.Fog(0x333d5c, 80, 210);
  }
  if (world.rain) world.rain.visible = weather === 'rain';
  for (const glow of world.floodGlows) glow.visible = weather !== 'day';
}

// Crowd animation: gentle bobbing normally, a jumping wave after a goal.
export function updateCrowd(t, dt) {
  if (!world.crowd) return;
  world.crowdWave = Math.max(0, world.crowdWave - dt * 0.35);
  const dummy = new THREE.Object3D();
  const amp = 0.05 + world.crowdWave * 0.55;
  const n = world.crowdBase.length;
  for (let i = 0; i < n; i++) {
    const b = world.crowdBase[i];
    dummy.position.set(b.x, b.y + Math.abs(Math.sin(t * (2 + world.crowdWave * 5) + b.phase)) * amp, b.z);
    dummy.rotation.y = b.phase;
    dummy.updateMatrix();
    world.crowd.setMatrixAt(i, dummy.matrix);
  }
  world.crowd.instanceMatrix.needsUpdate = true;
}

export function exciteCrowd(amount = 1) {
  world.crowdWave = Math.min(1.4, world.crowdWave + amount);
}

export function updateRain(dt) {
  if (!world.rain || !world.rain.visible) return;
  const pos = world.rain.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i) - dt * 16;
    if (y < 0) y = 26;
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
}
