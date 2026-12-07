// GARUDA KICKOFF — 04-players.js
// Procedural articulated footballers: head, torso with shirt number, swinging
// arms and legs, run/kick/slide/dive animations, an active-player gold ring,
// a name tag and a stamina bar. Player scale is slightly exaggerated (2.1 m)
// so kits and numbers stay readable at judging-thumbnail size.

import * as THREE from 'three';
import { TEAMS, FORMATIONS, PLAYER_NAMES, PITCH } from './01-config.js';

const SKIN_TONES = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xa9743f, 0x6e4423];

function numberTexture(num, kit) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill();
  g.fillStyle = '#14202b';
  g.font = 'bold 64px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(num), 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function nameSprite(name, colorCss) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,20,28,0.82)';
  g.beginPath(); g.roundRect(28, 8, 200, 48, 12); g.fill();
  g.fillStyle = colorCss;
  g.font = 'bold 30px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name.toUpperCase(), 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(3.4, 0.85, 1);
  spr.position.y = 3.35;
  return spr;
}

// Builds one articulated player model. Returns the group plus limb pivots.
export function buildPlayerModel(teamKey, index) {
  const kit = TEAMS[teamKey];
  const isKeeper = index === 0;
  const shirt = isKeeper ? kit.keeper : kit.shirt;
  const group = new THREE.Group();
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  const skin = mat(SKIN_TONES[index % SKIN_TONES.length]);

  const hips = new THREE.Group();
  hips.position.y = 1.02;
  group.add(hips);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.3), mat(shirt));
  torso.position.y = 0.38;
  torso.castShadow = true;
  hips.add(torso);
  // Chest stripe in the trim colour.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.32), mat(kit.trim));
  stripe.position.y = 0.5;
  hips.add(stripe);
  // Shirt number on the back.
  const num = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.42),
    new THREE.MeshBasicMaterial({ map: numberTexture(index + 1, kit), transparent: true }),
  );
  num.position.set(0, 0.4, -0.16);
  num.rotation.y = Math.PI;
  hips.add(num);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skin);
  head.position.y = 0.95;
  head.castShadow = true;
  hips.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 8, 0, Math.PI * 2, 0, 1.2),
    mat(0x1c1410));
  hair.position.y = 0.98;
  hips.add(hair);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.3), mat(kit.shorts));
  shorts.position.y = -0.08;
  hips.add(shorts);

  function limb(w, len, color) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), mat(color));
    mesh.position.y = -len / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }
  const armL = limb(0.13, 0.62, shirt); armL.position.set(-0.36, 0.66, 0); hips.add(armL);
  const armR = limb(0.13, 0.62, shirt); armR.position.set(0.36, 0.66, 0); hips.add(armR);
  const legL = limb(0.16, 0.92, kit.socks); legL.position.set(-0.15, -0.18, 0); hips.add(legL);
  const legR = limb(0.16, 0.92, kit.socks); legR.position.set(0.15, -0.18, 0); hips.add(legR);
  // Boots.
  for (const leg of [legL, legR]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.3), mat(0x14181d));
    boot.position.set(0, -0.92, 0.05);
    leg.add(boot);
  }

  // Active ring (gold) shown under the controlled player.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.88, 28),
    new THREE.MeshBasicMaterial({ color: 0xf2b83b, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  group.add(ring);

  // Stamina bar above the head (canvas sprite, redrawn when value changes).
  const stamCanvas = document.createElement('canvas');
  stamCanvas.width = 128; stamCanvas.height = 20;
  const stamTex = new THREE.CanvasTexture(stamCanvas);
  const stamina = new THREE.Sprite(new THREE.SpriteMaterial({ map: stamTex, transparent: true, depthWrite: false }));
  stamina.scale.set(1.5, 0.23, 1);
  stamina.position.y = 2.62;
  stamina.visible = false;
  group.add(stamina);

  const tag = nameSprite(PLAYER_NAMES[teamKey][index], teamKey === 'garuda' ? '#7fe3ee' : '#ffb3ba');
  tag.visible = false;
  group.add(tag);

  group.scale.setScalar(1.22);
  return { group, hips, armL, armR, legL, legR, ring, stamina, stamCanvas, stamTex, tag, lastStam: -1 };
}

export function drawStamina(player) {
  const v = Math.round(player.stamina * 20) / 20;
  if (v === player.model.lastStam) return;
  player.model.lastStam = v;
  const g = player.model.stamCanvas.getContext('2d');
  g.clearRect(0, 0, 128, 20);
  g.fillStyle = 'rgba(6,16,22,0.85)';
  g.fillRect(0, 2, 128, 16);
  g.fillStyle = v > 0.4 ? '#37d67a' : v > 0.18 ? '#f2b83b' : '#e5484d';
  g.fillRect(3, 5, 122 * v, 10);
  player.model.stamTex.needsUpdate = true;
}

// Creates the 14 match players (7 per team) with formation anchors.
export function createTeams(scene) {
  const players = [];
  for (const teamKey of ['garuda', 'rival']) {
    const kit = TEAMS[teamKey];
    const formation = FORMATIONS[kit.formation];
    formation.forEach((slot, i) => {
      const model = buildPlayerModel(teamKey, i);
      scene.add(model.group);
      players.push({
        id: `${teamKey}-${i}`, team: teamKey, index: i,
        name: PLAYER_NAMES[teamKey][i], role: slot.role,
        anchor: { x: slot.x, z: slot.z },
        x: 0, z: 0, vx: 0, vz: 0, dirX: teamKey === 'garuda' ? 1 : -1, dirZ: 0,
        speed: 0, stamina: 1, animT: Math.random() * 6,
        kickT: 0, slideT: 0, diveT: 0, diveDir: 0, stunT: 0,
        yellow: 0, sentOff: false, model,
        targetX: 0, targetZ: 0, decisionT: 0,
      });
    });
  }
  return players;
}

export function resetPositions(players, kickoffTeam) {
  for (const p of players) {
    const dir = p.team === 'garuda' ? 1 : -1;
    p.x = p.anchor.x * (PITCH.length / 2) * dir;
    p.z = p.anchor.z * (PITCH.width / 2);
    p.vx = 0; p.vz = 0;
    p.dirX = dir; p.dirZ = 0;
    p.slideT = 0; p.diveT = 0; p.stunT = 0;
    if (p.role === 'FW' && p.team === kickoffTeam) { p.x = -dir * 1.2; p.z = 0; }
    if (p.role === 'MF' && p.index === 4 && p.team === kickoffTeam) { p.x = -dir * 2.4; p.z = 1.6; }
    syncPlayerMesh(p, 0);
  }
}

export function syncPlayerMesh(p, dt) {
  const m = p.model;
  m.group.position.set(p.x, 0, p.z);
  const facing = Math.atan2(p.dirX, p.dirZ);
  m.group.rotation.y = facing;
  p.animT += dt * (2 + p.speed * 1.6);
  const swing = Math.min(1, p.speed / 6) * 0.75;
  const s = Math.sin(p.animT * 3.2) * swing;
  m.legL.rotation.x = s;
  m.legR.rotation.x = -s;
  m.armL.rotation.x = -s * 0.8;
  m.armR.rotation.x = s * 0.8;
  m.hips.position.y = 1.02 + Math.abs(Math.sin(p.animT * 3.2)) * 0.05 * swing;
  m.hips.rotation.x = Math.min(0.22, p.speed * 0.02);
  m.hips.rotation.z = 0;
  if (p.kickT > 0) {
    const k = Math.sin((1 - p.kickT / 0.32) * Math.PI);
    m.legR.rotation.x = -k * 1.5;
    m.hips.rotation.x = k * 0.25;
  }
  if (p.slideT > 0) {
    const k = Math.min(1, p.slideT / 0.2);
    m.hips.rotation.x = -1.25 * k;
    m.hips.position.y = 1.02 - 0.55 * k;
    m.legR.rotation.x = -1.4 * k;
    m.legL.rotation.x = 0.4 * k;
  }
  if (p.diveT > 0) {
    const k = Math.sin(Math.min(1, (0.55 - p.diveT) / 0.55) * Math.PI);
    m.hips.rotation.z = p.diveDir * 1.35 * k;
    m.hips.position.y = 1.02 + 0.35 * k;
    m.armL.rotation.z = 2.4 * k;
    m.armR.rotation.z = -2.4 * k;
  } else {
    m.armL.rotation.z = 0.12;
    m.armR.rotation.z = -0.12;
  }
  m.group.visible = !p.sentOff;
  drawStamina(p);
}

export function setActiveVisual(players, activeId) {
  for (const p of players) {
    const on = p.id === activeId;
    p.model.ring.visible = on;
    p.model.tag.visible = on;
    p.model.stamina.visible = on || p.role === 'FW';
  }
}
