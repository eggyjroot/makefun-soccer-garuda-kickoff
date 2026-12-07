
import * as THREE from 'three';
import { TEAMS, FORMATIONS, PLAYER_NAMES, PITCH, clamp } from './01-config.js';
import { ball } from './05-ball.js';
const SKIN_TONES = [0xe8b88a, 0xd99e66, 0xb97a45, 0x8a5a33, 0xf0c8a0, 0xa06a3c, 0x6e4423];
const HAIR_COLORS = [0x17110c, 0x241a12, 0x0d0d0f, 0x3a2a18, 0x11100e, 0x54401f, 0x1c1410];
const BOOT_COLORS = [0xd8e021, 0xe8edf2, 0xe63b2e, 0xf2f2f2, 0x2e7de6, 0xff8a1e, 0xd8e021];
const BOOT_BASES = [0x14181d, 0x1a2029, 0x241418, 0x14181d, 0x121a26, 0x201612, 0x14181d];
const FACE_ROWS = {
  garuda: [
    [0x8a5a33, 0x17110c, 6, 2, 0, '#2a1c10', 1.1, 1.0, 0], [0xd99e66, 0x0d0d0f, 0, 0, 1, '#1c1410', 0.9, 0.9, 1],
    [0xb97a45, 0x241a12, 5, 1, 2, '#3a2410', 1.0, 1.1, 0], [0xf0c8a0, 0xc9a24d, 7, 0, 1, '#2e5a3c', 0.85, 0.95, 0],
    [0xe8b88a, 0x17110c, 3, 1, 0, '#2a1c10', 1.0, 1.0, 2], [0xa06a3c, 0x11100e, 2, 0, 2, '#1c1410', 0.95, 1.05, 0],
    [0x6e4423, 0x0d0d0f, 5, 1, 0, '#241608', 1.15, 1.15, 0],
  ],
  rival: [
    [0xe8b88a, 0x3a2a18, 0, 2, 2, '#2a1c10', 1.0, 0.9, 2], [0xb97a45, 0x17110c, 1, 0, 0, '#1c1410', 1.05, 1.0, 0],
    [0xd99e66, 0x0d0d0f, 4, 1, 1, '#2a1c10', 0.9, 1.0, 0], [0x8a5a33, 0x11100e, 3, 2, 0, '#241608', 1.1, 1.05, 0],
    [0xf0c8a0, 0x6b4a1f, 0, 0, 1, '#2e4a6b', 0.85, 0.9, 1], [0xa06a3c, 0x241a12, 2, 0, 2, '#1c1410', 1.0, 1.1, 0],
    [0x6e4423, 0x0d0d0f, 6, 1, 0, '#241608', 1.1, 1.1, 0],
  ],
};
const FACES = Object.fromEntries(Object.entries(FACE_ROWS).map(([t, rows]) => [t, rows.map(
  ([skin, hair, style, beard, brow, iris, nose, mouth, extra]) =>
    ({ skin, hair, style, beard, brow, iris, nose, mouth, mole: extra === 1, band: extra === 2 }))]));
function css(hex) { return '#' + hex.toString(16).padStart(6, '0'); }
function kitTexture(teamKey, index, isKeeper) {
  const kit = TEAMS[teamKey]; const base = isKeeper ? kit.keeper : kit.shirt;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = css(base); g.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 4) {
    const a = 0.05 + 0.05 * Math.sin(x * 0.11 + index);
    g.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
    g.fillRect(x, 0, 2, 256);
  }
  g.fillStyle = css(kit.trim); g.fillRect(120, 0, 10, 256); g.fillRect(382, 0, 10, 256);
  g.fillRect(0, 0, 512, 16); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 16, 512, 4);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.4; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(0, 238); g.lineTo(512, 238); g.stroke(); g.setLineDash([]);
  const dark = isKeeper ? '#14202b' : (teamKey === 'garuda' ? '#ffffff' : '#ffffff');
  g.fillStyle = dark; g.beginPath(); g.arc(196, 62, 17, 0, 7); g.fill(); g.fillStyle = css(base);
  g.font = '900 19px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(teamKey === 'garuda' ? 'G' : 'N', 196, 64); g.fillStyle = dark;
  g.font = '900 30px Arial'; g.fillText(isKeeper ? 'KEEPER' : kit.sponsor, 256, 118);
  g.font = '700 13px Arial'; g.fillText('NUSANTARA CUP', 256, 142); g.font = '900 15px Arial'; g.fillText('GK', 322, 62);
  const name = PLAYER_NAMES[teamKey][index].toUpperCase();
  for (const ox of [0, 512]) {
    g.fillStyle = dark; g.font = '800 21px Arial'; g.fillText(name, ox, 52); g.font = '900 96px Arial'; g.fillText(String(index + 1), ox, 138);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function nameSprite(name, teamKey) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d');
  const accent = teamKey === 'garuda' ? '#e63946' : '#4d7dd1';
  g.fillStyle = 'rgba(6,10,16,0.97)'; g.beginPath(); g.roundRect(18, 6, 220, 44, 9); g.fill();
  g.strokeStyle = accent; g.lineWidth = 3; g.beginPath(); g.roundRect(19.5, 7.5, 217, 41, 8); g.stroke();
  g.fillStyle = accent; g.fillRect(22, 10, 7, 36); g.fillStyle = '#f4f7fa'; g.font = '700 25px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name.toUpperCase(), 138, 29);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(1.72, 0.38, 1); spr.position.y = 2.5;
  return spr;
}
function capsule(r, len, color, rough = 0.7) {
  const m = new THREE.Mesh(
    new THREE.CapsuleGeometry(r, len, 4, 10),
    new THREE.MeshStandardMaterial({ color, roughness: rough }),
  ); m.castShadow = true;
  return m;
}
function buildFigure(opt) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: opt.skin, roughness: 0.64,
    emissive: opt.skin, emissiveIntensity: 0.015,
  });
  const skin = (r, len) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), skinMat); m.castShadow = true;
    return m;
  };
  const hips = new THREE.Group(); hips.position.y = 1.0; group.add(hips);
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.205, 0.3, 14),
    new THREE.MeshStandardMaterial({ color: opt.shorts, roughness: 0.8 }),
  ); pelvis.scale.z = 0.74; pelvis.position.y = 0.02; pelvis.castShadow = true; hips.add(pelvis);
  const torsoGroup = new THREE.Group(); torsoGroup.position.y = 0.14; hips.add(torsoGroup);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.168, 0.58, 20, 1, false, Math.PI, Math.PI * 2),
    new THREE.MeshStandardMaterial({ map: opt.kitTex, roughness: 0.62 }),
  ); torso.scale.z = 0.72; torso.position.y = 0.29; torso.castShadow = true; torsoGroup.add(torso);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.1, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: opt.shirt, roughness: 0.7, side: THREE.DoubleSide }));
  hem.scale.z = 0.74; hem.position.y = 0.03; torsoGroup.add(hem);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ color: opt.shirt, roughness: 0.65 }));
    sh.position.set(s * 0.21, 0.54, 0); sh.castShadow = true; torsoGroup.add(sh);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), skinMat);
  neck.position.y = 0.62; torsoGroup.add(neck); const headGroup = new THREE.Group(); headGroup.position.y = 0.66; torsoGroup.add(headGroup); const fv = opt.face;
  const skinDark = new THREE.MeshStandardMaterial({ color: new THREE.Color(opt.skin).offsetHSL(0, 0.02, -0.05), roughness: 0.66 });
  const skinLight = new THREE.MeshStandardMaterial({ color: new THREE.Color(opt.skin).offsetHSL(0, -0.01, 0.02), roughness: 0.5 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 18), skinMat);
  head.scale.set(0.93, 1.08, 0.99); head.position.y = 0.145; head.castShadow = true; headGroup.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 12), skinMat);
  jaw.scale.set(0.88, 0.82, 0.9); jaw.position.set(0, 0.045, 0.018); jaw.castShadow = true; headGroup.add(jaw);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), skinLight); chin.scale.set(1.05, 0.7, 0.9); chin.position.set(0, 0.002, 0.082); headGroup.add(chin);
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), skinLight); cheek.scale.set(1.2, 0.8, 0.38); cheek.position.set(s * 0.084, 0.095, 0.082);
    headGroup.add(cheek);
  }
  const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.13, 3, 8), skinDark);
  ridge.rotation.z = Math.PI / 2; ridge.position.set(0, 0.188, 0.122); headGroup.add(ridge);
  const browMat = new THREE.MeshStandardMaterial({ color: opt.hair, roughness: 0.9 });
  const brows = {}, lids = {};
  for (const s of [-1, 1]) {
    const key = s < 0 ? 'L' : 'R'; const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.06, 3, 8), browMat);
    brow.rotation.z = Math.PI / 2 + s * (fv.brow === 1 ? -0.12 : fv.brow === 2 ? 0.18 : 0.03);
    brow.position.set(s * 0.058, 0.202, 0.142); headGroup.add(brow); brows[key] = brow; const socket = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), skinDark);
    socket.scale.set(1.2, 0.85, 0.5); socket.position.set(s * 0.056, 0.152, 0.118); headGroup.add(socket);
    const ball3 = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfdfdf6, roughness: 0.25 }));
    ball3.position.set(s * 0.058, 0.152, 0.134); headGroup.add(ball3);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(fv.iris), roughness: 0.3 }));
    iris.scale.set(1, 1, 0.55); iris.position.set(s * 0.058, 0.152, 0.155); headGroup.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x0a0603 }));
    pupil.scale.set(1, 1, 0.5); pupil.position.set(s * 0.058, 0.152, 0.163); headGroup.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(s * 0.058 + 0.006, 0.159, 0.165); headGroup.add(glint);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0255, 12, 8, 0, Math.PI * 2, 0, 1.5), skinMat);
    lid.scale.set(1.15, 0.9, 0.7); lid.rotation.x = 0.95; lid.position.set(s * 0.058, 0.164, 0.134);
    headGroup.add(lid); lids[key] = lid; const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.45, 1.05, 0.68); ear.position.set(s * 0.134, 0.13, 0.002); headGroup.add(ear);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), skinDark);
    earIn.scale.set(0.4, 0.8, 0.6); earIn.position.set(s * 0.14, 0.13, 0.008); headGroup.add(earIn);
  }
  const bridge = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.075, 4), skinDark);
  bridge.rotation.x = 1.62; bridge.scale.set(0.75 * fv.nose, 1, 1); bridge.position.set(0, 0.118, 0.136); headGroup.add(bridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skinLight); noseTip.scale.set(1.15 * fv.nose, 0.8, 0.9); noseTip.position.set(0, 0.09, 0.152);
  headGroup.add(noseTip);
  for (const s of [-1, 1]) {
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 6, 5), skinDark); nos.position.set(s * 0.013 * fv.nose, 0.078, 0.144); headGroup.add(nos);
  }
  const mouthGroup = new THREE.Group(); mouthGroup.position.set(0, 0.04, 0.118); headGroup.add(mouthGroup);
  const mouthDark = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x3d1006, roughness: 0.8 }));
  mouthDark.scale.set(2.0 * fv.mouth, 0.35, 0.45); mouthDark.position.set(0, -0.002, 0.004); mouthGroup.add(mouthDark);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.046 * fv.mouth, 0.013, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.35 }));
  teeth.position.set(0, 0.006, 0.012); teeth.scale.y = 0.01; mouthGroup.add(teeth);
  const lipMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opt.skin).offsetHSL(0.01, 0.22, -0.16), roughness: 0.55 });
  const lips = {};
  for (const s of [-1, 1]) {
    const key = s < 0 ? 'L' : 'R'; const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.03, 3, 8), lipMat);
    lip.rotation.z = Math.PI / 2; lip.position.set(s * 0.024 * fv.mouth, 0.004, 0.013); mouthGroup.add(lip); lips[key] = lip;
  }
  const lipLow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.034, 3, 8), lipMat);
  lipLow.rotation.z = Math.PI / 2; lipLow.position.set(0, -0.011, 0.012); mouthGroup.add(lipLow);
  if (fv.mole) {
    const mole = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 5),
      new THREE.MeshStandardMaterial({ color: 0x2a1a0c, roughness: 0.8 }));
    mole.position.set(0.062, 0.062, 0.112); headGroup.add(mole);
  }
  const hairMat = new THREE.MeshStandardMaterial({ color: opt.hair, roughness: 0.88 });
  if (fv.beard === 2) {
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), hairMat);
    chin.scale.set(1.02, 0.74, 0.92); chin.position.set(0, 0.032, 0.045); headGroup.add(chin);
    const mo = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.02, 0.026), hairMat); mo.position.set(0, 0.08, 0.134); mo.rotation.x = 0.2; headGroup.add(mo);
  }
  if (fv.band) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.151, 0.151, 0.046, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: opt.bandColor ?? 0xf5f5f5, roughness: 0.55, side: THREE.DoubleSide }),
    ); band.scale.set(0.95, 1, 1.0); band.position.y = 0.207; headGroup.add(band);
  }
  const cap = (r, len, y, sy = 1.07) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, len), hairMat);
    m.scale.set(0.96, sy, 1.01); m.position.y = y; m.castShadow = true; headGroup.add(m);
    return m;
  };
  let tailMesh = null; const hs = fv.style;
  if (hs === 1) {
    cap(0.148, 0.6, 0.146, 1.03); const moh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.27), hairMat);
    moh.position.set(0, 0.305, -0.012); headGroup.add(moh);
  } else if (hs === 2) {
    cap(0.15, 1.28, 0.15); tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.17, 3, 8), hairMat);
    tailMesh.position.set(0, 0.21, -0.165); tailMesh.rotation.x = 0.45; headGroup.add(tailMesh);
  } else if (hs === 3) {
    cap(0.148, 1.08, 0.141, 1.02);
  } else if (hs === 4) {
    cap(0.152, 1.5, 0.15); const back = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.27, 0.05), hairMat);
    back.position.set(0, 0.075, -0.128); headGroup.add(back);
  } else if (hs === 5) {
    cap(0.149, 0.85, 0.147, 1.04);
    const curls = [[0, 0.315, 0.02, 0.058], [-0.07, 0.29, 0.05, 0.05], [0.07, 0.29, 0.05, 0.05], [-0.1, 0.25, -0.03, 0.047], [0.1, 0.25, -0.03, 0.047], [0, 0.3, -0.08, 0.052], [-0.05, 0.27, 0.1, 0.044], [0.05, 0.27, 0.1, 0.044]];
    for (const [x, y, z, r] of curls) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), hairMat); s.position.set(x, y, z); headGroup.add(s);
    }
  } else if (hs === 6) {
  } else {
    cap(0.152, 1.35, 0.149);
    for (const s of [-1, 1]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.05), hairMat); sb.position.set(s * 0.126, 0.155, 0.055); headGroup.add(sb);
    }
  }
  function arm(side) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.235, 0.5, 0); torsoGroup.add(pivot);
    const sleeve = capsule(0.066, 0.13, opt.shirt, 0.65); sleeve.position.y = -0.09; pivot.add(sleeve);
    const up = skin(0.052, 0.17); up.position.y = -0.24; pivot.add(up); const elbow = new THREE.Group(); elbow.position.y = -0.34; pivot.add(elbow);
    const fore = skin(0.046, 0.2);
    fore.position.y = -0.13;
    elbow.add(fore); const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat); hand.position.y = -0.28; elbow.add(hand);
    return { pivot, elbow, hand };
  }
  const aL = arm(-1), aR = arm(1);
  if (opt.captain) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xf2b83b, roughness: 0.5 }),
    ); band.position.y = -0.16; aL.pivot.add(band);
  }
  const fingerSets = [];
  if (opt.keeper) {
    for (const a of [aL, aR]) {
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.6 }));
      glove.position.y = -0.29; a.elbow.add(glove); const fingers = [];
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.035, 2, 6), glove.material); f.position.set((i - 1.5) * 0.028, -0.36, 0.01);
        a.elbow.add(f); fingers.push(f);
      }
      fingerSets.push(fingers);
    }
  }
  function leg(side) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.105, -0.04, 0); hips.add(pivot);
    const shortLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.08, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: opt.shorts, roughness: 0.8 }),
    ); shortLeg.position.y = -0.09; shortLeg.castShadow = true; pivot.add(shortLeg); const thigh = skin(0.07, 0.24); thigh.position.y = -0.28; pivot.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.44; pivot.add(knee); const shin = capsule(0.056, 0.3, opt.socks, 0.75); shin.position.y = -0.2; knee.add(shin);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10),
      new THREE.MeshStandardMaterial({ color: opt.trim, roughness: 0.7 }),
    ); stripe.position.y = -0.06; knee.add(stripe); const boot = new THREE.Group(); boot.position.y = -0.42; knee.add(boot);
    const bM = new THREE.MeshStandardMaterial({ color: opt.bootBase, roughness: 0.38, metalness: 0.08 });
    const accM = new THREE.MeshStandardMaterial({ color: opt.boot, roughness: 0.35, emissive: opt.boot, emissiveIntensity: 0.12 });
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.047, 0.17, 4, 10), bM);
    up.rotation.x = Math.PI / 2; up.scale.set(0.92, 1, 0.72); up.position.set(0, -0.015, 0.045); up.castShadow = true; boot.add(up);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), accM);
    toe.scale.set(0.9, 0.62, 1.05); toe.position.set(0, -0.028, 0.165); boot.add(toe);
    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), bM);
    heel.scale.set(0.88, 0.95, 0.7); heel.position.set(0, -0.012, -0.075); boot.add(heel);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.055, 10), bM);
    col.position.set(0, 0.022, -0.045); boot.add(col);
    for (const sx of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.026), accM);
      sw.position.set(sx * 0.045, -0.018, 0.05); sw.rotation.y = sx * Math.PI / 2; sw.rotation.z = 0.18; boot.add(sw);
    }
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.018, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.85 }));
    sole.position.set(0, -0.055, 0.05); boot.add(sole);
    const sM = new THREE.MeshStandardMaterial({ color: 0xd7dde6, roughness: 0.3, metalness: 0.5 });
    for (const [sx, sz] of [[-0.032, 0.15], [0.032, 0.15], [-0.036, 0.05], [0.036, 0.05], [-0.032, -0.06], [0.032, -0.06]]) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.022, 6), sM);
      stud.position.set(sx, -0.072, sz); boot.add(stud);
    }
    return { pivot, knee, boot };
  }
  const lL = leg(-1), lR = leg(1);
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x04140a, transparent: true, opacity: 0.34, depthWrite: false }),
  ); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.015; group.add(blob);
  return {
    group, hips, torsoGroup, headGroup, faceVar: fv, faceKey: opt.faceKey, brows, lids, lips, lipLow, teeth, mouthDark, tailMesh,
    armL: aL.pivot, armR: aR.pivot, foreL: aL.elbow, foreR: aR.elbow,
    legL: lL.pivot, legR: lR.pivot, shinL: lL.knee, shinR: lR.knee, bootL: lL.boot, bootR: lR.boot, hem, fingerSets,
    blob,
  };
}
export function buildPlayerModel(teamKey, index) {
  const kit = TEAMS[teamKey]; const isKeeper = index === 0; const fv = FACES[teamKey][index];
  const fig = buildFigure({
    shirt: isKeeper ? kit.keeper : kit.shirt,
    trim: kit.trim, shorts: kit.shorts, socks: kit.socks,
    kitTex: kitTexture(teamKey, index, isKeeper),
    skin: fv.skin, hair: fv.hair, face: fv, faceKey: teamKey + index,
    bandColor: kit.trim,
    boot: BOOT_COLORS[index % BOOT_COLORS.length],
    bootBase: BOOT_BASES[index % BOOT_BASES.length],
    captain: index === 4, keeper: isKeeper,
  });
  const group = fig.group;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.8, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
  ); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.visible = false; group.add(ring);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 32),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.14, depthWrite: false }),
  ); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.025; disc.visible = false; group.add(disc); const stamCanvas = document.createElement('canvas');
  stamCanvas.width = 128; stamCanvas.height = 18; const stamTex = new THREE.CanvasTexture(stamCanvas);
  const stamina = new THREE.Sprite(new THREE.SpriteMaterial({ map: stamTex, transparent: true, depthWrite: false }));
  stamina.scale.set(1.35, 0.19, 1); stamina.position.y = 2.42; stamina.visible = false; group.add(stamina);
  const tag = nameSprite(PLAYER_NAMES[teamKey][index], teamKey); tag.visible = false; group.add(tag); const hVar = 0.97 + ((index * 37) % 5) * 0.02;
  group.scale.set(1.1 * (0.96 + ((index * 13) % 4) * 0.03), 1.12 * hVar, 1.1);
  return {
    ...fig, ring, disc, stamina, stamCanvas, stamTex, tag,
    lastStam: -1, faceMood: 'neutral',
  };
}
export function drawStamina(player) {
  const v = Math.round(player.stamina * 20) / 20;
  if (v === player.model.lastStam) return;
  player.model.lastStam = v; const g = player.model.stamCanvas.getContext('2d'); g.clearRect(0, 0, 128, 18); g.fillStyle = 'rgba(6,12,18,0.85)';
  g.fillRect(0, 2, 128, 14); g.fillStyle = v > 0.4 ? '#37d67a' : v > 0.18 ? '#f2b83b' : '#e5484d'; g.fillRect(3, 5, 122 * v, 8); player.model.stamTex.needsUpdate = true;
}
export function createTeams(scene) {
  const players = [];
  for (const teamKey of ['garuda', 'rival']) {
    const kit = TEAMS[teamKey]; const formation = FORMATIONS[kit.formation];
    formation.forEach((slot, i) => {
      const model = buildPlayerModel(teamKey, i); scene.add(model.group);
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
        pose: { swing: 0, lean: 0, leanZ: 0, kick: 0, slide: 0, dive: 0, celeb: 0, sad: 0, twist: 0,
          browT: 0, browY: 0, lid: 0, mouthO: 0.12, mouthA: 0.05, teeth: 0, headYawC: 0, headPitchC: 0 },
        dist: 0, phase: Math.random() * 6.28, lastFace: 0,
      });
    });
  }
  return players;
}
export function resetPositions(players, kickoffTeam) {
  for (const p of players) {
    const dir = p.team === 'garuda' ? 1 : -1; p.x = p.anchor.x * (PITCH.length / 2) * dir; p.z = p.anchor.z * (PITCH.width / 2);
    p.vx = 0; p.vz = 0; p.dirX = dir; p.dirZ = 0; p.slideT = 0; p.diveT = 0; p.stunT = 0; p.mood = null;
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
  const pose = p.pose || (p.pose = { swing: 0, lean: 0, leanZ: 0, kick: 0, slide: 0, dive: 0, celeb: 0, sad: 0, twist: 0,
    browT: 0, browY: 0, lid: 0, mouthO: 0.12, mouthA: 0.05, teeth: 0, headYawC: 0, headPitchC: 0 });
  m.group.position.set(p.x, 0, p.z); const facing = Math.atan2(p.dirX, p.dirZ); let dFace = facing - (p.lastFace ?? facing);
  while (dFace > Math.PI) dFace -= Math.PI * 2;
  while (dFace < -Math.PI) dFace += Math.PI * 2;
  p.lastFace = facing; m.group.rotation.y = facing; const speedN = clamp(p.speed / 7.5, 0, 1); p.dist = (p.dist || 0) + p.speed * dt;
  const stride = 1.25 + speedN * 0.65; p.phase = (p.phase || 0) + (dt > 0 ? (p.speed * dt / stride) * Math.PI : 0);
  if (dt === 0) p.phase = 1.15 + (p.index || 0) * 0.62;
  const ph = p.phase; const s = Math.sin(ph), s2 = Math.sin(ph + Math.PI); const kickCurve = p.kickT > 0 ? Math.sin((1 - p.kickT / 0.32) * Math.PI) : 0;
  const diveCurve = p.diveT > 0 ? Math.sin(Math.min(1, (0.55 - p.diveT) / 0.55) * Math.PI) : 0;
  const ax = dt > 0 ? (p.vx - (p.pvx ?? p.vx)) / dt : 0; const az = dt > 0 ? (p.vz - (p.pvz ?? p.vz)) / dt : 0;
  p.pvx = p.vx; p.pvz = p.vz; const aFwd = ax * p.dirX + az * p.dirZ; const aLat = -ax * p.dirZ + az * p.dirX; pose.swing = blend(pose.swing, speedN, 14, dt || 0.016);
  pose.lean = blend(pose.lean, speedN * 0.16 + clamp(aFwd * 0.014, -0.09, 0.13), 11, dt || 0.016);
  pose.leanZ = blend(pose.leanZ, clamp(-dFace * 1.6 - aLat * 0.016, -0.34, 0.34), 10, dt || 0.016); pose.kick = blend(pose.kick, kickCurve, 26, dt || 0.016);
  pose.slide = blend(pose.slide, p.slideT > 0 ? 1 : 0, 16, dt || 0.016); pose.dive = blend(pose.dive, diveCurve, 19, dt || 0.016);
  pose.celeb = blend(pose.celeb, p.mood === 'cel' ? 1 : 0, 9, dt || 0.016); pose.sad = blend(pose.sad, p.mood === 'sad' ? 1 : 0, 9, dt || 0.016);
  pose.twist = blend(pose.twist, clamp(dFace * 2.2, -0.4, 0.4) + pose.kick * 0.3, 12, dt || 0.016); const sw = pose.swing, t = p.animT += dt;
  const bendL = (0.12 + 0.95 * Math.max(0, Math.sin(ph - 0.7))) * sw; const bendR = (0.12 + 0.95 * Math.max(0, Math.sin(ph + Math.PI - 0.7))) * sw;
  let legLX = s * 0.8 * sw, legRX = s2 * 0.8 * sw; let shinLX = bendL, shinRX = bendR; legRX = legRX * (1 - pose.kick) + (-1.55) * pose.kick;
  shinRX = shinRX * (1 - pose.kick) + (0.5 * (1 - pose.kick) + 0.08) * pose.kick;
  legLX = legLX * (1 - pose.kick * 0.6) + 0.25 * pose.kick; legRX = legRX * (1 - pose.slide) + (-1.52) * pose.slide;
  shinRX = shinRX * (1 - pose.slide) + 0.12 * pose.slide; legLX = legLX * (1 - pose.slide) + 0.55 * pose.slide;
  shinLX = shinLX * (1 - pose.slide) + 0.9 * pose.slide; legLX = legLX * (1 - pose.dive) + 0.3 * pose.dive;
  legRX = legRX * (1 - pose.dive) + 0.42 * pose.dive; const cs = p.celebStyle || 0;
  if (pose.celeb > 0.02) {
    if (cs === 0) {
      legRX = legRX * (1 - pose.celeb) + (-1.2) * pose.celeb; shinRX = shinRX * (1 - pose.celeb) + 1.5 * pose.celeb;
      legLX = legLX * (1 - pose.celeb) + (-1.2) * pose.celeb; shinLX = shinLX * (1 - pose.celeb) + 1.5 * pose.celeb;
    } else if (cs === 2) {
      legLX = legLX * (1 - pose.celeb) + (-0.5) * pose.celeb; legRX = legRX * (1 - pose.celeb) + 0.4 * pose.celeb;
      shinLX = shinLX * (1 - pose.celeb) + 0.9 * pose.celeb; shinRX = shinRX * (1 - pose.celeb) + 0.9 * pose.celeb;
    }
  }
  m.legL.rotation.x = legLX; m.legR.rotation.x = legRX; m.shinL.rotation.x = shinLX; m.shinR.rotation.x = shinRX;
  m.bootL.rotation.x = (Math.sin(ph - 1.25) * 0.55 - 0.12) * sw * (1 - pose.kick) + pose.kick * 0.3;
  m.bootR.rotation.x = (Math.sin(ph + Math.PI - 1.25) * 0.55 - 0.12) * sw * (1 - pose.kick) - pose.kick * 0.55;
  let armLX = Math.sin(ph + Math.PI - 0.38) * 0.68 * sw, armRX = Math.sin(ph - 0.38) * 0.68 * sw; let armLZ = 0.14 + sw * 0.06, armRZ = -0.14 - sw * 0.06;
  let foreLX = -(0.42 + sw * 0.4 + Math.max(0, Math.sin(ph - 0.4)) * 0.22 * sw); let foreRX = -(0.42 + sw * 0.4 + Math.max(0, Math.sin(ph + Math.PI - 0.4)) * 0.22 * sw);
  if (pose.celeb > 0.02) {
    const up = cs === 1 ? 1.5 : 2.75; armLZ = armLZ * (1 - pose.celeb) + up * pose.celeb; armRZ = armRZ * (1 - pose.celeb) - up * pose.celeb;
    armLX *= (1 - pose.celeb); armRX *= (1 - pose.celeb);
    foreLX *= (1 - pose.celeb); foreRX *= (1 - pose.celeb);
  }
  if (pose.dive > 0.02) {
    const lead = (p.diveDir || 1) > 0 ? -2.65 : 2.65; armLZ = armLZ * (1 - pose.dive) + (lead > 0 ? lead : 0.95) * pose.dive;
    armRZ = armRZ * (1 - pose.dive) + (lead < 0 ? lead : -0.95) * pose.dive;
    foreLX *= (1 - pose.dive); foreRX *= (1 - pose.dive);
  }
  if (pose.sad > 0.02) {
    armLX *= (1 - pose.sad); armRX *= (1 - pose.sad);
    foreLX = foreLX * (1 - pose.sad) - 0.08 * pose.sad;
    foreRX = foreRX * (1 - pose.sad) - 0.08 * pose.sad;
  }
  m.armL.rotation.x = armLX; m.armR.rotation.x = armRX; m.armL.rotation.z = armLZ; m.armR.rotation.z = armRZ; m.foreL.rotation.x = foreLX; m.foreR.rotation.x = foreRX;
  let hipsY = 1.0 + (0.5 - 0.5 * Math.cos(ph * 2)) * 0.052 * sw + Math.max(0, Math.sin(ph * 2 + 0.6)) * 0.018 * sw; hipsY -= pose.slide * 0.44; hipsY += pose.dive * 0.3;
  if (pose.celeb > 0.02) {
    hipsY += cs === 0 ? -0.45 * pose.celeb : Math.abs(Math.sin(t * 6)) * 0.22 * pose.celeb;
  }
  m.hips.position.y = hipsY; m.hips.rotation.x = pose.lean - pose.slide * 0.88 + pose.kick * 0.22 - pose.celeb * (cs === 0 ? 0.35 : 0.05);
  m.hips.rotation.z = pose.leanZ + p.diveDir * 1.4 * pose.dive; m.hips.rotation.y = pose.celeb > 0.02 && cs === 2 ? Math.sin(t * 5) * 0.9 * pose.celeb : 0;
  m.torsoGroup.rotation.y = pose.twist + s * 0.07 * sw; m.torsoGroup.rotation.z = pose.leanZ * 0.5;
  const ripple = 1 + Math.sin(t * 13 + ph) * 0.012 * sw + Math.abs(pose.twist) * 0.03;
  m.torsoGroup.scale.set(ripple, 1, 2 - ripple); m.hem.rotation.z = Math.sin(ph) * 0.07 * sw + pose.leanZ * 0.4;
  m.hem.rotation.x = Math.cos(ph) * 0.05 * sw + pose.lean * 0.3;
  if (m.tailMesh) { m.tailMesh.rotation.x = 0.45 + Math.sin(ph - 0.5) * 0.22 * sw; m.tailMesh.rotation.z = Math.sin(ph) * 0.14 * sw; }
  if (m.fingerSets) for (const fingers of m.fingerSets) {
    fingers.forEach((f, i) => { f.rotation.z = (i - 1.5) * (0.08 + pose.dive * 0.34); f.rotation.x = -pose.dive * 0.25; });
  }
  const bdx = ball.x - p.x, bdz = ball.z - p.z; const bDist = Math.hypot(bdx, bdz) || 1; let lookYaw = Math.atan2(bdx, bdz) - facing;
  while (lookYaw > Math.PI) lookYaw -= Math.PI * 2;
  while (lookYaw < -Math.PI) lookYaw += Math.PI * 2;
  const isCarrier = ball.owner === p; const wantYaw = isCarrier ? Math.sin(t * 0.8 + p.index) * 0.22 : clamp(lookYaw, -0.62, 0.62);
  const wantPitch = p.lookLock ? 0.04 : isCarrier ? 0.06 : clamp(0.34 - bDist * 0.012, 0.02, 0.3); pose.headYawC = blend(pose.headYawC, wantYaw, 7, dt || 0.016);
  pose.headPitchC = blend(pose.headPitchC, wantPitch, 7, dt || 0.016);
  m.headGroup.rotation.x = pose.sad * 0.38 - pose.celeb * 0.18 + sw * 0.05 + pose.headPitchC * (1 - pose.celeb);
  m.headGroup.rotation.y = (clamp(-dFace * 1.2, -0.35, 0.35) + pose.headYawC) * (1 - pose.celeb) + (p.headYaw || 0);
  if (dt > 0) p.focusT = Math.max(0, (p.focusT || 0) - dt);
  const mood = p.mood === 'cel' ? 'cel' : p.mood === 'sad' ? 'sad'
    : (p.mood === 'grit' || p.speed > 7.2 || p.kickT > 0.05) ? 'grit'
    : (p.mood === 'focus' || p.focusT > 0) ? 'focus' : 'neutral'; m.faceMood = mood;
  const EX = {
    neutral: { browT: 0.04, browY: 0, lid: 0, mouthO: 0.12, mouthA: 0.06, teeth: 0 },
    focus: { browT: 0.42, browY: -0.009, lid: 0.007, mouthO: 0.05, mouthA: 0, teeth: 0 },
    grit: { browT: 0.52, browY: -0.011, lid: 0.009, mouthO: 0.4, mouthA: -0.05, teeth: 1 },
    cel: { browT: -0.16, browY: 0.013, lid: 0.005, mouthO: 1, mouthA: 0.42, teeth: 0.7 },
    sad: { browT: -0.46, browY: 0.007, lid: 0.002, mouthO: 0.1, mouthA: -0.42, teeth: 0 },
  }[mood];
  const eb = dt || 0.016; pose.browT = blend(pose.browT, EX.browT, 11, eb); pose.browY = blend(pose.browY, EX.browY, 11, eb); pose.lid = blend(pose.lid, EX.lid, 11, eb);
  pose.mouthO = blend(pose.mouthO, EX.mouthO, 11, eb); pose.mouthA = blend(pose.mouthA, EX.mouthA, 11, eb); pose.teeth = blend(pose.teeth, EX.teeth, 11, eb);
  const baseTilt = m.faceVar.brow === 1 ? -0.12 : m.faceVar.brow === 2 ? 0.18 : 0.03;
  m.brows.L.rotation.z = Math.PI / 2 - baseTilt + pose.browT; m.brows.R.rotation.z = Math.PI / 2 + baseTilt - pose.browT;
  m.brows.L.position.y = m.brows.R.position.y = 0.202 + pose.browY; m.lids.L.position.y = m.lids.R.position.y = 0.164 - pose.lid;
  m.mouthDark.scale.y = 0.18 + pose.mouthO * 0.95; m.teeth.scale.y = Math.max(0.01, pose.teeth);
  m.teeth.position.y = 0.006 - pose.mouthO * 0.002; m.lips.L.rotation.z = Math.PI / 2 - pose.mouthA;
  m.lips.R.rotation.z = Math.PI / 2 + pose.mouthA; m.lips.L.position.y = 0.004 + pose.mouthA * 0.012;
  m.lips.R.position.y = 0.004 + pose.mouthA * 0.012; m.lipLow.position.y = -0.011 - pose.mouthO * 0.009;
  const air = clamp((hipsY - 1.0) * 1.6 + pose.dive * 0.4, 0, 0.6); m.blob.material.opacity = 0.34 - air * 0.3; const bs = 1 + air * 0.5; m.blob.scale.set(bs, bs, 1);
  if (m.ring.visible) {
    const rp = 1 + Math.sin(t * 5) * 0.07; m.ring.scale.set(rp, rp, 1);
  }
  m.group.visible = !p.sentOff; drawStamina(p);
}
export function setActiveVisual(players, activeId) {
  for (const p of players) {
    const on = p.id === activeId; p.model.ring.visible = on; p.model.disc.visible = on; p.model.tag.visible = on; p.model.stamina.visible = on || p.role === 'FW';
  }
}
export function buildReferee(scene) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#15181d'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#f2b83b'; g.fillRect(0, 0, 256, 8);
  g.fillStyle = '#f5f5f5'; g.font = '900 26px Arial'; g.textAlign = 'center'; g.fillText('REFEREE', 128, 66);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const fig = buildFigure({
    shirt: 0x15181d, trim: 0xf2b83b, shorts: 0x15181d, socks: 0x15181d,
    kitTex: tex, skin: 0xb97a45, hair: 0x17110c,
    face: { style: 3, beard: 1, brow: 0, iris: '#2a1c10', nose: 1.0, mouth: 0.95 }, faceKey: 'ref',
    boot: 0xf2b83b, bootBase: 0x14181d, captain: false, keeper: false,
  });
  fig.group.scale.setScalar(1.08);
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(0.15, 0.21),
    new THREE.MeshBasicMaterial({ color: 0xf7d117, side: THREE.DoubleSide }),
  ); card.position.set(0, -0.34, 0.06); card.visible = false; fig.foreR.add(card); scene.add(fig.group);
  return { ...fig, card, phase: 0, dist: 0 };
}
export function syncReferee(ref, x, z, dirX, dirZ, speed, dt, cardColor) {
  ref.group.position.set(x, 0, z); ref.group.rotation.y = Math.atan2(dirX, dirZ); ref.dist += speed * dt; ref.phase += dt > 0 ? (speed * dt / 1.4) * Math.PI : 0;
  const sw = clamp(speed / 6, 0, 1); const s = Math.sin(ref.phase), s2 = Math.sin(ref.phase + Math.PI);
  const showCard = !!cardColor; ref.legL.rotation.x = s * 0.7 * sw; ref.legR.rotation.x = s2 * 0.7 * sw;
  ref.shinL.rotation.x = (0.1 + 0.8 * Math.max(0, Math.sin(ref.phase - 0.7))) * sw;
  ref.shinR.rotation.x = (0.1 + 0.8 * Math.max(0, Math.sin(ref.phase + Math.PI - 0.7))) * sw;
  ref.armL.rotation.x = s2 * 0.5 * sw; ref.armL.rotation.z = 0.14; ref.foreL.rotation.x = -0.5;
  if (showCard) {
    ref.armR.rotation.x = -2.6; ref.armR.rotation.z = -0.3; ref.foreR.rotation.x = -0.15; ref.card.visible = true;
    ref.card.material.color.setHex(cardColor === 'red' ? 0xe5484d : 0xf7d117);
  } else {
    ref.armR.rotation.x = s * 0.5 * sw; ref.armR.rotation.z = -0.14; ref.foreR.rotation.x = -0.5; ref.card.visible = false;
  }
  ref.hips.position.y = 1.0 + Math.abs(Math.sin(ref.phase)) * 0.05 * sw; ref.hips.rotation.x = sw * 0.12;
}
