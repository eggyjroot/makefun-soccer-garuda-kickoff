
import * as THREE from 'three';
import { TEAMS, FORMATIONS, PLAYER_NAMES, PITCH, clamp } from './01-config.js';

const SKIN_TONES = [0xe8b88a, 0xd99e66, 0xb97a45, 0x8a5a33, 0xf0c8a0, 0xa06a3c, 0x6e4423];
const HAIR_COLORS = [0x17110c, 0x241a12, 0x0d0d0f, 0x3a2a18, 0x11100e, 0x54401f, 0x1c1410];
const BOOT_COLORS = [0xd8e021, 0x14181d, 0xe63b2e, 0xf2f2f2, 0x2e7de6, 0xff8a1e, 0x14181d];

function css(hex) { return '#' + hex.toString(16).padStart(6, '0'); }

function kitTexture(teamKey, index, isKeeper) {
  const kit = TEAMS[teamKey];
  const base = isKeeper ? kit.keeper : kit.shirt;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = css(base); g.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 4) {
    const a = 0.05 + 0.05 * Math.sin(x * 0.11 + index);
    g.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
    g.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 512, Math.random() * 256, 1.6, 1.6);
  }
  g.fillStyle = css(kit.trim);
  g.fillRect(120, 0, 10, 256); g.fillRect(382, 0, 10, 256);
  g.fillRect(0, 0, 512, 16);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 16, 512, 4);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.4; g.setLineDash([5, 4]);
  g.beginPath(); g.moveTo(0, 238); g.lineTo(512, 238); g.stroke();
  g.setLineDash([]);
  const dark = isKeeper ? '#14202b' : (teamKey === 'garuda' ? '#ffffff' : '#ffffff');
  g.fillStyle = dark;
  g.beginPath(); g.arc(196, 62, 17, 0, 7); g.fill();
  g.fillStyle = css(base);
  g.font = '900 19px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(teamKey === 'garuda' ? 'G' : 'N', 196, 64);
  g.fillStyle = dark;
  g.font = '900 30px Arial';
  g.fillText(isKeeper ? 'KEEPER' : kit.sponsor, 256, 118);
  g.font = '700 13px Arial';
  g.fillText('NUSANTARA CUP', 256, 142);
  g.font = '900 15px Arial';
  g.fillText('GK', 322, 62);
  const name = PLAYER_NAMES[teamKey][index].toUpperCase();
  for (const ox of [0, 512]) {
    g.fillStyle = dark;
    g.font = '800 21px Arial';
    g.fillText(name, ox, 52);
    g.font = '900 96px Arial';
    g.fillText(String(index + 1), ox, 138);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const FACE_TEX = {};
function faceTexture(mood) {
  if (FACE_TEX[mood]) return FACE_TEX[mood];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.lineCap = 'round';
  const brow = (x1, y1, x2, y2, w = 9) => {
    g.strokeStyle = 'rgba(24,16,10,0.92)'; g.lineWidth = w;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  };
  const eye = (x, y, squint) => {
    if (squint) {
      g.strokeStyle = 'rgba(24,16,10,0.95)'; g.lineWidth = 7;
      g.beginPath(); g.arc(x, y + 4, 13, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      return;
    }
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(x, y, 14, 9, 0, 0, 7); g.fill();
    g.fillStyle = '#2a1c10';
    g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x + 2, y - 2, 2, 0, 7); g.fill();
  };
  g.strokeStyle = 'rgba(90,50,25,0.55)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(128, 118); g.lineTo(122, 148); g.lineTo(134, 150); g.stroke();
  g.fillStyle = 'rgba(160,80,50,0.16)';
  g.beginPath(); g.ellipse(66, 152, 20, 11, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(190, 152, 20, 11, 0, 0, 7); g.fill();
  if (mood === 'cel') {
    brow(52, 74, 96, 66); brow(160, 66, 204, 74);
    eye(74, 104, true); eye(182, 104, true);
    g.fillStyle = '#4a1608';
    g.beginPath(); g.ellipse(128, 188, 30, 19, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#fff'; g.fillRect(102, 172, 52, 11);
    g.strokeStyle = 'rgba(24,16,10,0.8)'; g.lineWidth = 3; g.strokeRect(102, 172, 52, 11);
  } else if (mood === 'sad') {
    brow(52, 66, 96, 80); brow(160, 80, 204, 66);
    eye(74, 106, false); eye(182, 106, false);
    g.strokeStyle = 'rgba(60,25,15,0.9)'; g.lineWidth = 7;
    g.beginPath(); g.arc(128, 206, 22, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  } else if (mood === 'grit') {
    brow(52, 82, 96, 92); brow(160, 92, 204, 82);
    eye(74, 108, false); eye(182, 108, false);
    g.fillStyle = '#fff'; g.fillRect(104, 178, 48, 14);
    g.strokeStyle = 'rgba(24,16,10,0.85)'; g.lineWidth = 3; g.strokeRect(104, 178, 48, 14);
    g.beginPath();
    for (let x = 112; x < 150; x += 8) { g.moveTo(x, 178); g.lineTo(x, 192); }
    g.stroke();
  } else {
    brow(54, 78, 94, 76); brow(162, 76, 202, 78);
    eye(74, 105, false); eye(182, 105, false);
    g.strokeStyle = 'rgba(60,25,15,0.85)'; g.lineWidth = 6;
    g.beginPath(); g.arc(128, 176, 17, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  FACE_TEX[mood] = tex;
  return tex;
}

function nameSprite(name, teamKey) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,12,18,0.82)';
  g.beginPath(); g.roundRect(18, 6, 220, 44, 8); g.fill();
  g.fillStyle = teamKey === 'garuda' ? '#e63946' : '#4d7dd1';
  g.fillRect(18, 6, 7, 44);
  g.fillStyle = '#f4f7fa';
  g.font = '700 25px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name.toUpperCase(), 136, 29);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(2.5, 0.55, 1);
  spr.position.y = 2.62;
  return spr;
}

function capsule(r, len, color, rough = 0.7) {
  const m = new THREE.Mesh(
    new THREE.CapsuleGeometry(r, len, 4, 10),
    new THREE.MeshStandardMaterial({ color, roughness: rough }),
  );
  m.castShadow = true;
  return m;
}

function buildFigure(opt) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: opt.skin, roughness: 0.52,
    emissive: opt.skin, emissiveIntensity: 0.07,
  });
  const skin = (r, len) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), skinMat);
    m.castShadow = true;
    return m;
  };
  const hips = new THREE.Group();
  hips.position.y = 1.0;
  group.add(hips);

  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.205, 0.3, 14),
    new THREE.MeshStandardMaterial({ color: opt.shorts, roughness: 0.8 }),
  );
  pelvis.scale.z = 0.74;
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  hips.add(pelvis);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.14;
  hips.add(torsoGroup);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.168, 0.58, 20, 1, false, Math.PI, Math.PI * 2),
    new THREE.MeshStandardMaterial({ map: opt.kitTex, roughness: 0.62 }),
  );
  torso.scale.z = 0.72;
  torso.position.y = 0.29;
  torso.castShadow = true;
  torsoGroup.add(torso);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ color: opt.shirt, roughness: 0.65 }));
    sh.position.set(s * 0.21, 0.54, 0);
    sh.castShadow = true;
    torsoGroup.add(sh);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), skinMat);
  neck.position.y = 0.62;
  torsoGroup.add(neck);
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.66;
  torsoGroup.add(headGroup);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.138, 20, 16), skinMat);
  head.scale.set(0.92, 1.1, 0.98);
  head.position.y = 0.13;
  head.castShadow = true;
  headGroup.add(head);
  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.141, 0.134, 0.23, 16, 1, true, -0.64, 1.28),
    new THREE.MeshBasicMaterial({ map: faceTexture('neutral'), transparent: true, depthWrite: false }),
  );
  face.position.y = 0.125;
  headGroup.add(face);
  const hairMat = new THREE.MeshStandardMaterial({ color: opt.hair, roughness: 0.85 });
  const hairStyle = opt.hairStyle % 5;
  if (hairStyle === 1) {
    const moh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.24), hairMat);
    moh.position.set(0, 0.3, -0.01); headGroup.add(moh);
  } else if (hairStyle === 2) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, 1.15), hairMat);
    cap.scale.set(0.95, 1.05, 1); cap.position.y = 0.155; headGroup.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), hairMat);
    bun.position.set(0, 0.3, -0.1); headGroup.add(bun);
  } else if (hairStyle === 3) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 8, 0, Math.PI * 2, 0, 0.9), hairMat);
    cap.scale.set(0.94, 1.02, 0.99); cap.position.y = 0.145; headGroup.add(cap);
  } else if (hairStyle === 4) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, 1.5), hairMat);
    cap.scale.set(0.97, 1.08, 1.02); cap.position.y = 0.15; headGroup.add(cap);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.07), hairMat);
    back.position.set(0, 0.1, -0.12); headGroup.add(back);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.147, 14, 8, 0, Math.PI * 2, 0, 1.25), hairMat);
    cap.scale.set(0.95, 1.06, 1); cap.position.y = 0.152; headGroup.add(cap);
  }

  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.235, 0.5, 0);
    torsoGroup.add(pivot);
    const sleeve = capsule(0.066, 0.13, opt.shirt, 0.65);
    sleeve.position.y = -0.09;
    pivot.add(sleeve);
    const upper = skin(0.052, 0.17);
    upper.position.y = -0.24;
    pivot.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.34;
    pivot.add(elbow);
    const fore = skin(0.046, 0.2);
    fore.position.y = -0.13;
    elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.position.y = -0.28;
    elbow.add(hand);
    return { pivot, elbow, hand };
  }
  const aL = arm(-1), aR = arm(1);
  if (opt.captain) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xf2b83b, roughness: 0.5 }),
    );
    band.position.y = -0.16;
    aL.pivot.add(band);
  }
  if (opt.keeper) {
    for (const a of [aL, aR]) {
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.6 }));
      glove.position.y = -0.29;
      a.elbow.add(glove);
    }
  }

  function leg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.105, -0.04, 0);
    hips.add(pivot);
    const shortLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.08, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: opt.shorts, roughness: 0.8 }),
    );
    shortLeg.position.y = -0.09;
    shortLeg.castShadow = true;
    pivot.add(shortLeg);
    const thigh = skin(0.07, 0.24);
    thigh.position.y = -0.28;
    pivot.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    pivot.add(knee);
    const shin = capsule(0.056, 0.3, opt.socks, 0.75);
    shin.position.y = -0.2;
    knee.add(shin);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10),
      new THREE.MeshStandardMaterial({ color: opt.trim, roughness: 0.7 }),
    );
    stripe.position.y = -0.06;
    knee.add(stripe);
    const boot = new THREE.Group();
    boot.position.y = -0.42;
    knee.add(boot);
    const bootMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.07, 0.27),
      new THREE.MeshStandardMaterial({ color: opt.boot, roughness: 0.45 }),
    );
    bootMesh.position.set(0, -0.02, 0.05);
    bootMesh.castShadow = true;
    boot.add(bootMesh);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8),
      bootMesh.material);
    toe.scale.set(0.95, 0.65, 1.1);
    toe.position.set(0, -0.03, 0.18);
    boot.add(toe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.29),
      new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.9 }));
    sole.position.set(0, -0.06, 0.05);
    boot.add(sole);
    return { pivot, knee };
  }
  const lL = leg(-1), lR = leg(1);

  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x04140a, transparent: true, opacity: 0.34, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.015;
  group.add(blob);

  return {
    group, hips, torsoGroup, headGroup, face,
    armL: aL.pivot, armR: aR.pivot, foreL: aL.elbow, foreR: aR.elbow,
    legL: lL.pivot, legR: lR.pivot, shinL: lL.knee, shinR: lR.knee,
    blob,
  };
}

export function buildPlayerModel(teamKey, index) {
  const kit = TEAMS[teamKey];
  const isKeeper = index === 0;
  const fig = buildFigure({
    shirt: isKeeper ? kit.keeper : kit.shirt,
    trim: kit.trim, shorts: kit.shorts, socks: kit.socks,
    kitTex: kitTexture(teamKey, index, isKeeper),
    skin: SKIN_TONES[index % SKIN_TONES.length],
    hair: HAIR_COLORS[index % HAIR_COLORS.length],
    hairStyle: index + (teamKey === 'rival' ? 2 : 0),
    boot: BOOT_COLORS[index % BOOT_COLORS.length],
    captain: index === 4, keeper: isKeeper,
  });
  const group = fig.group;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.8, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  group.add(ring);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.025;
  disc.visible = false;
  group.add(disc);
  const stamCanvas = document.createElement('canvas');
  stamCanvas.width = 128; stamCanvas.height = 18;
  const stamTex = new THREE.CanvasTexture(stamCanvas);
  const stamina = new THREE.Sprite(new THREE.SpriteMaterial({ map: stamTex, transparent: true, depthWrite: false }));
  stamina.scale.set(1.35, 0.19, 1);
  stamina.position.y = 2.42;
  stamina.visible = false;
  group.add(stamina);
  const tag = nameSprite(PLAYER_NAMES[teamKey][index], teamKey);
  tag.visible = false;
  group.add(tag);
  const hVar = 0.97 + ((index * 37) % 5) * 0.02;
  group.scale.set(1.1 * (0.96 + ((index * 13) % 4) * 0.03), 1.12 * hVar, 1.1);
  return {
    ...fig, ring, disc, stamina, stamCanvas, stamTex, tag,
    lastStam: -1, faceMood: 'neutral',
  };
}

export function drawStamina(player) {
  const v = Math.round(player.stamina * 20) / 20;
  if (v === player.model.lastStam) return;
  player.model.lastStam = v;
  const g = player.model.stamCanvas.getContext('2d');
  g.clearRect(0, 0, 128, 18);
  g.fillStyle = 'rgba(6,12,18,0.85)';
  g.fillRect(0, 2, 128, 14);
  g.fillStyle = v > 0.4 ? '#37d67a' : v > 0.18 ? '#f2b83b' : '#e5484d';
  g.fillRect(3, 5, 122 * v, 8);
  player.model.stamTex.needsUpdate = true;
}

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
        rating: 6.5, mood: null, celebStyle: 0,
        pose: { swing: 0, lean: 0, leanZ: 0, kick: 0, slide: 0, dive: 0, celeb: 0, sad: 0, twist: 0 },
        dist: 0, phase: Math.random() * 6.28, lastFace: 0,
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
    p.mood = null;
    if (p.role === 'FW' && p.team === kickoffTeam) { p.x = -dir * 1.2; p.z = 0; }
    if (p.role === 'MF' && p.index === 4 && p.team === kickoffTeam) { p.x = -dir * 2.4; p.z = 1.6; }
    syncPlayerMesh(p, 0);
  }
}

function blend(cur, target, rate, dt) {
  return cur + (target - cur) * Math.min(1, dt * rate);
}

export function syncPlayerMesh(p, dt) {
  const m = p.model;
  const pose = p.pose || (p.pose = { swing: 0, lean: 0, leanZ: 0, kick: 0, slide: 0, dive: 0, celeb: 0, sad: 0, twist: 0 });
  m.group.position.set(p.x, 0, p.z);
  const facing = Math.atan2(p.dirX, p.dirZ);
  let dFace = facing - (p.lastFace ?? facing);
  while (dFace > Math.PI) dFace -= Math.PI * 2;
  while (dFace < -Math.PI) dFace += Math.PI * 2;
  p.lastFace = facing;
  m.group.rotation.y = facing;

  const speedN = clamp(p.speed / 7.5, 0, 1);
  p.dist = (p.dist || 0) + p.speed * dt;
  const stride = 1.25 + speedN * 0.65;
  p.phase = (p.phase || 0) + (dt > 0 ? (p.speed * dt / stride) * Math.PI : 0);
  if (dt === 0) p.phase = 1.15 + (p.index || 0) * 0.62; // staged stills: fixed readable stride
  const ph = p.phase;
  const s = Math.sin(ph), s2 = Math.sin(ph + Math.PI);

  const kickCurve = p.kickT > 0 ? Math.sin((1 - p.kickT / 0.32) * Math.PI) : 0;
  const diveCurve = p.diveT > 0 ? Math.sin(Math.min(1, (0.55 - p.diveT) / 0.55) * Math.PI) : 0;
  pose.swing = blend(pose.swing, speedN, 10, dt || 0.016);
  pose.lean = blend(pose.lean, speedN * 0.16, 8, dt || 0.016);
  pose.leanZ = blend(pose.leanZ, clamp(-dFace * 1.6, -0.3, 0.3), 7, dt || 0.016);
  pose.kick = blend(pose.kick, kickCurve, 22, dt || 0.016);
  pose.slide = blend(pose.slide, p.slideT > 0 ? 1 : 0, 14, dt || 0.016);
  pose.dive = blend(pose.dive, diveCurve, 16, dt || 0.016);
  pose.celeb = blend(pose.celeb, p.mood === 'cel' ? 1 : 0, 6, dt || 0.016);
  pose.sad = blend(pose.sad, p.mood === 'sad' ? 1 : 0, 6, dt || 0.016);
  pose.twist = blend(pose.twist, clamp(dFace * 2.2, -0.4, 0.4) + pose.kick * 0.3, 9, dt || 0.016);
  const sw = pose.swing, t = p.animT += dt;

  const bendL = (0.12 + 0.95 * Math.max(0, Math.sin(ph - 0.7))) * sw;
  const bendR = (0.12 + 0.95 * Math.max(0, Math.sin(ph + Math.PI - 0.7))) * sw;
  let legLX = s * 0.8 * sw, legRX = s2 * 0.8 * sw;
  let shinLX = bendL, shinRX = bendR;
  legRX = legRX * (1 - pose.kick) + (-1.55) * pose.kick;
  shinRX = shinRX * (1 - pose.kick) + (0.5 * (1 - pose.kick) + 0.08) * pose.kick;
  legLX = legLX * (1 - pose.kick * 0.6) + 0.25 * pose.kick;
  legRX = legRX * (1 - pose.slide) + (-1.35) * pose.slide;
  shinRX = shinRX * (1 - pose.slide) + 0.05 * pose.slide;
  legLX = legLX * (1 - pose.slide) + 0.55 * pose.slide;
  shinLX = shinLX * (1 - pose.slide) + 0.9 * pose.slide;
  legLX = legLX * (1 - pose.dive) + 0.3 * pose.dive;
  legRX = legRX * (1 - pose.dive) + 0.42 * pose.dive;
  const cs = p.celebStyle || 0;
  if (pose.celeb > 0.02) {
    if (cs === 0) { // knee slide
      legRX = legRX * (1 - pose.celeb) + (-1.2) * pose.celeb;
      shinRX = shinRX * (1 - pose.celeb) + 1.5 * pose.celeb;
      legLX = legLX * (1 - pose.celeb) + (-1.2) * pose.celeb;
      shinLX = shinLX * (1 - pose.celeb) + 1.5 * pose.celeb;
    } else if (cs === 2) { // jump spin: legs tucked
      legLX = legLX * (1 - pose.celeb) + (-0.5) * pose.celeb;
      legRX = legRX * (1 - pose.celeb) + 0.4 * pose.celeb;
      shinLX = shinLX * (1 - pose.celeb) + 0.9 * pose.celeb;
      shinRX = shinRX * (1 - pose.celeb) + 0.9 * pose.celeb;
    }
  }
  m.legL.rotation.x = legLX;
  m.legR.rotation.x = legRX;
  m.shinL.rotation.x = shinLX;
  m.shinR.rotation.x = shinRX;

  let armLX = s2 * 0.65 * sw, armRX = s * 0.65 * sw;
  let armLZ = 0.14 + sw * 0.06, armRZ = -0.14 - sw * 0.06;
  let foreLX = -(0.4 + sw * 0.45), foreRX = -(0.4 + sw * 0.45);
  if (pose.celeb > 0.02) {
    const up = cs === 1 ? 1.5 : 2.75;
    armLZ = armLZ * (1 - pose.celeb) + up * pose.celeb;
    armRZ = armRZ * (1 - pose.celeb) - up * pose.celeb;
    armLX *= (1 - pose.celeb); armRX *= (1 - pose.celeb);
    foreLX *= (1 - pose.celeb); foreRX *= (1 - pose.celeb);
  }
  if (pose.dive > 0.02) {
    armLZ = armLZ * (1 - pose.dive) + 2.5 * pose.dive;
    armRZ = armRZ * (1 - pose.dive) - 2.5 * pose.dive;
  }
  if (pose.sad > 0.02) {
    armLX *= (1 - pose.sad); armRX *= (1 - pose.sad);
    foreLX = foreLX * (1 - pose.sad) - 0.08 * pose.sad;
    foreRX = foreRX * (1 - pose.sad) - 0.08 * pose.sad;
  }
  m.armL.rotation.x = armLX; m.armR.rotation.x = armRX;
  m.armL.rotation.z = armLZ; m.armR.rotation.z = armRZ;
  m.foreL.rotation.x = foreLX; m.foreR.rotation.x = foreRX;

  let hipsY = 1.0 + Math.abs(Math.sin(ph)) * 0.055 * sw;
  hipsY -= pose.slide * 0.52;
  hipsY += pose.dive * 0.3;
  if (pose.celeb > 0.02) {
    hipsY += cs === 0 ? -0.45 * pose.celeb : Math.abs(Math.sin(t * 6)) * 0.22 * pose.celeb;
  }
  m.hips.position.y = hipsY;
  m.hips.rotation.x = pose.lean - pose.slide * 1.15 + pose.kick * 0.22 - pose.celeb * (cs === 0 ? 0.35 : 0.05);
  m.hips.rotation.z = pose.leanZ + p.diveDir * 1.4 * pose.dive;
  m.hips.rotation.y = pose.celeb > 0.02 && cs === 2 ? Math.sin(t * 5) * 0.9 * pose.celeb : 0;
  m.torsoGroup.rotation.y = pose.twist + s * 0.07 * sw;
  m.torsoGroup.rotation.z = pose.leanZ * 0.5;
  const ripple = 1 + Math.sin(t * 13 + ph) * 0.012 * sw + Math.abs(pose.twist) * 0.03;
  m.torsoGroup.scale.set(ripple, 1, 2 - ripple);
  m.headGroup.rotation.x = pose.sad * 0.38 - pose.celeb * 0.18 + sw * 0.05;
  m.headGroup.rotation.y = clamp(-dFace * 1.2, -0.35, 0.35) * (1 - pose.celeb);

  const mood = p.mood === 'cel' ? 'cel' : p.mood === 'sad' ? 'sad' : p.speed > 7.2 ? 'grit' : 'neutral';
  if (m.faceMood !== mood) {
    m.faceMood = mood;
    m.face.material.map = faceTexture(mood);
    m.face.material.needsUpdate = true;
  }
  const air = clamp((hipsY - 1.0) * 1.6 + pose.dive * 0.4, 0, 0.6);
  m.blob.material.opacity = 0.34 - air * 0.3;
  const bs = 1 + air * 0.5;
  m.blob.scale.set(bs, bs, 1);
  if (m.ring.visible) {
    const rp = 1 + Math.sin(t * 5) * 0.07;
    m.ring.scale.set(rp, rp, 1);
  }
  m.group.visible = !p.sentOff;
  drawStamina(p);
}

export function setActiveVisual(players, activeId) {
  for (const p of players) {
    const on = p.id === activeId;
    p.model.ring.visible = on;
    p.model.disc.visible = on;
    p.model.tag.visible = on;
    p.model.stamina.visible = on || p.role === 'FW';
  }
}

export function buildReferee(scene) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#15181d'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#f2b83b'; g.fillRect(0, 0, 256, 8);
  g.fillStyle = '#f5f5f5';
  g.font = '900 26px Arial'; g.textAlign = 'center';
  g.fillText('REFEREE', 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const fig = buildFigure({
    shirt: 0x15181d, trim: 0xf2b83b, shorts: 0x15181d, socks: 0x15181d,
    kitTex: tex, skin: SKIN_TONES[2], hair: 0x17110c, hairStyle: 3,
    boot: 0x14181d, captain: false, keeper: false,
  });
  fig.group.scale.setScalar(1.08);
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 0.21),
    new THREE.MeshBasicMaterial({ color: 0xf7d117, side: THREE.DoubleSide }),
  );
  card.position.set(0, -0.34, 0.06);
  card.visible = false;
  fig.foreR.add(card);
  scene.add(fig.group);
  return { ...fig, card, phase: 0, dist: 0 };
}

export function syncReferee(ref, x, z, dirX, dirZ, speed, dt, cardColor) {
  ref.group.position.set(x, 0, z);
  ref.group.rotation.y = Math.atan2(dirX, dirZ);
  ref.dist += speed * dt;
  ref.phase += dt > 0 ? (speed * dt / 1.4) * Math.PI : 0;
  const sw = clamp(speed / 6, 0, 1);
  const s = Math.sin(ref.phase), s2 = Math.sin(ref.phase + Math.PI);
  const showCard = !!cardColor;
  ref.legL.rotation.x = s * 0.7 * sw;
  ref.legR.rotation.x = s2 * 0.7 * sw;
  ref.shinL.rotation.x = (0.1 + 0.8 * Math.max(0, Math.sin(ref.phase - 0.7))) * sw;
  ref.shinR.rotation.x = (0.1 + 0.8 * Math.max(0, Math.sin(ref.phase + Math.PI - 0.7))) * sw;
  ref.armL.rotation.x = s2 * 0.5 * sw;
  ref.armL.rotation.z = 0.14;
  ref.foreL.rotation.x = -0.5;
  if (showCard) {
    ref.armR.rotation.x = -2.6;
    ref.armR.rotation.z = -0.3;
    ref.foreR.rotation.x = -0.15;
    ref.card.visible = true;
    ref.card.material.color.setHex(cardColor === 'red' ? 0xe5484d : 0xf7d117);
  } else {
    ref.armR.rotation.x = s * 0.5 * sw;
    ref.armR.rotation.z = -0.14;
    ref.foreR.rotation.x = -0.5;
    ref.card.visible = false;
  }
  ref.hips.position.y = 1.0 + Math.abs(Math.sin(ref.phase)) * 0.05 * sw;
  ref.hips.rotation.x = sw * 0.12;
}
