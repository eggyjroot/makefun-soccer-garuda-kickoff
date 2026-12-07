
import * as THREE from 'three';
import { PITCH, MATCH, clamp, makeRng } from './01-config.js';
import { buildWorld, updateCrowd, updateRain, setWeather, burstGrass, updateGrass, updateWorldFx, buildTrophy } from './03-world.js';
import { createTeams, syncPlayerMesh, buildReferee, syncReferee } from './04-players.js';
import { buildBall, ball, syncBallMesh, ballSpeed } from './05-ball.js';
import { G, tickMatch, startMatch, startCup, startDuel, hooks, say, loadCupSave, hasCupSave } from './08-match.js';
import { bindInput, updateControl } from './07-input.js';
import { bindHud, updateHud } from './09-hud.js';
import { stageShot } from './11-shots.js';
import { initAudio, setMuted } from './02-audio.js';
const params = new URLSearchParams(location.search); const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1); const testMode = params.get('test') === '1'; const stripMode = params.get('strip') === '1';
let renderer, scene, camera; let confetti = null, confettiData = [], confettiT = 99;
let reticle = null, offsideLine = null, passLane = null; let referee = null, trophy = null;
let refState = { x: 0, z: 8, dirX: 1, dirZ: 0, speed: 0 };
let shake = 0, prevBallOwner = null, fovCur = 50; let camPos = new THREE.Vector3(0, 30, 46); let camLook = new THREE.Vector3(0, 0, 0); let lastTime = 0;
let framesRendered = 0; let stripFrame = 0;
function buildConfetti() {
  const COUNT = 320; const geo = new THREE.PlaneGeometry(0.22, 0.14);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: false });
  confetti = new THREE.InstancedMesh(geo, mat, COUNT); const colors = [0xf2b83b, 0x35d3e6, 0xff5a6e, 0xf5f0e6, 0x37d67a]; const color = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    color.setHex(colors[i % colors.length]); confetti.setColorAt(i, color);
  }
  confetti.visible = false; scene.add(confetti);
}
export function burstConfetti(rng = Math.random) {
  confettiData = [];
  for (let i = 0; i < 320; i++) {
    confettiData.push({
      x: ball.x + (rng() - 0.5) * 22,
      y: 6 + rng() * 9,
      z: ball.z + (rng() - 0.5) * 18,
      vy: -(1 + rng() * 2.2),
      vx: (rng() - 0.5) * 1.6,
      vz: (rng() - 0.5) * 1.6,
      rot: rng() * Math.PI * 2,
      vr: (rng() - 0.5) * 7,
    });
  }
  confettiT = 0; confetti.visible = true;
}
function updateConfetti(dt, frozen = false) {
  if (!confetti || !confetti.visible) return;
  if (!frozen) confettiT += dt;
  if (confettiT > 4.5) { confetti.visible = false; return; }
  const dummy = new THREE.Object3D();
  confettiData.forEach((c, i) => {
    const t = frozen ? 1.1 : confettiT; dummy.position.set(c.x + c.vx * t, Math.max(0.2, c.y + c.vy * t), c.z + c.vz * t);
    dummy.rotation.set(c.rot + c.vr * t, c.rot * 1.7 + c.vr * t, c.rot); dummy.updateMatrix(); confetti.setMatrixAt(i, dummy.matrix);
  });
  confetti.instanceMatrix.needsUpdate = true;
}
function buildIndicators() {
  reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.58, 28),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
  ); reticle.visible = false; scene.add(reticle);
  offsideLine = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, PITCH.width),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.5 }),
  ); offsideLine.rotation.x = -Math.PI / 2; offsideLine.position.y = 0.04; offsideLine.visible = false; scene.add(offsideLine);
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  passLane = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x7fe3ee, transparent: true, opacity: 0.85 }));
  passLane.visible = false; scene.add(passLane);
}
function updateIndicators(t) {
  const closeCam = G.state === 'duel' || G.state === 'duel-keep' || G.cameraMode === 'penalty' || G.cameraMode === 'keep';
  for (const p of G.players) {
    if (closeCam) { p.model.tag.visible = false; p.model.stamina.visible = false; }
  }
  const aiming = G.state === 'duel' || G.state === 'freekick'; reticle.visible = !!aiming;
  if (aiming) {
    const gx = PITCH.length / 2; const az = G.state === 'duel' && G.duel ? G.duel.aimX : 2.4; const ay = G.state === 'duel' && G.duel ? G.duel.aimY : 1.8;
    reticle.position.set(gx - 0.15, ay, az); reticle.rotation.y = -Math.PI / 2; const s = 1 + Math.sin(t * 5) * 0.12; reticle.scale.set(s, s, 1);
  }
  const garudaBall = ball.owner && ball.owner.team === 'garuda';
  offsideLine.visible = !!garudaBall && G.state === 'play' && G.shotMode !== 'kickoff'; passLane.visible = !!garudaBall && G.state === 'play' && G.shotMode !== 'kickoff';
  if (garudaBall) {
    const defs = G.players.filter((p) => p.team === 'rival' && p.role !== 'GK' && !p.sentOff)
      .map((p) => p.x).sort((a, b) => b - a);
    if (defs.length) offsideLine.position.x = defs[0];
    const mates = G.players.filter((p) => p.team === 'garuda' && p !== ball.owner && p.role !== 'GK' && !p.sentOff)
      .sort((a, b) => (b.x - a.x));
    if (mates.length) {
      const attr = passLane.geometry.attributes.position; attr.setXYZ(0, ball.x, 0.25, ball.z); attr.setXYZ(1, mates[0].x, 0.25, mates[0].z);
      attr.needsUpdate = true;
    }
  }
}
function cameraTarget() {
  if (stripMode) {
    const fw = G.players.find((p) => p.id === 'garuda-6');
    return {
      pos: new THREE.Vector3(fw.x - 6.5, 2.6, fw.z + 6.8),
      look: new THREE.Vector3(fw.x + 2.5, 1.0, fw.z),
    };
  }
  const mode = G.shotMode ? G.cameraMode : (
    G.state === 'duel' ? 'penalty' :
    G.state === 'duel-keep' ? 'keep' :
    G.state === 'replay' ? 'replay' :
    G.state === 'menu' ? 'wide' : 'broadcast');
  switch (mode) {
    case 'wide':
      return { pos: new THREE.Vector3(-3.5, 12.5, 19.5), look: new THREE.Vector3(1.5, 0.6, 0.5) };
    case 'kickoff':
      return { pos: new THREE.Vector3(0, 4.2, 11.8), look: new THREE.Vector3(0, 0.6, -1) };
    case 'attack':
      return { pos: new THREE.Vector3(ball.x - 4.2, 3.1, 7), look: new THREE.Vector3(ball.x + 4, 1.05, ball.z * 0.5) };
    case 'penalty':
      return { pos: new THREE.Vector3(ball.x - 6.6, 1.9, 8.0), look: new THREE.Vector3(ball.x + 4.6, 1.05, -0.2) };
    case 'faces':
      return { pos: new THREE.Vector3(0, 1.72, 5.6), look: new THREE.Vector3(0, 1.42, 0) };
    case 'keep':
      return { pos: new THREE.Vector3(-PITCH.length / 2 - 3.2, 3.2, 0), look: new THREE.Vector3(ball.x, 1, ball.z) };
    case 'replay': {
      const ang = Math.floor(Math.max(0, 3.2 - G.stateT) / 1.1) % 3;
      if (ang === 1) return { pos: new THREE.Vector3(ball.x - 5, 2.6, ball.z + 8), look: new THREE.Vector3(ball.x + 3, 1, ball.z) };
      if (ang === 2) return { pos: new THREE.Vector3(refState.x - 1.5, 2.1, refState.z + 1.5), look: new THREE.Vector3(ball.x, 1, ball.z) };
      return { pos: new THREE.Vector3(ball.x - 9, 8, 20), look: new THREE.Vector3(ball.x + 4, 1, ball.z) };
    }
    case 'cup':
      return { pos: new THREE.Vector3(19.5, 4.6, 13), look: new THREE.Vector3(28.4, 1.4, 1.8) };
    default: {
      const dir = ball.owner ? (ball.owner.team === 'garuda' ? 1 : -1) : Math.sign(ball.vx || 1);
      const lead = clamp(Math.abs(ball.vx) * 0.22, 0, 4.5) * dir + dir * 2.2; const fx = clamp(ball.x * 0.58, -21, 21);
      return {
        pos: new THREE.Vector3(fx, 13.5, 21.5),
        look: new THREE.Vector3(ball.x * 0.78 + lead, 0.4, ball.z * 0.4),
      };
    }
  }
}
function updateCamera(dt) {
  const { pos, look } = cameraTarget();
  const charging = G.charge && G.charge.active;
  const wantFov = G.shotMode === 'faces' ? 38
    : G.shotMode === 'kickoff' ? 36
    : G.shotMode === 'attack' ? 42
    : G.shotMode === 'penalty' ? 42
    : G.state === 'menu' ? 54
    : charging || ballSpeed() > 15 ? 43 : stripMode ? 46 : 49; fovCur += (wantFov - fovCur) * Math.min(1, dt * 3.5);
  if (Math.abs(camera.fov - fovCur) > 0.05) { camera.fov = fovCur; camera.updateProjectionMatrix(); }
  const k = G.shotMode ? 1 : Math.min(1, dt * 3.4); camPos.lerp(pos, k); camLook.lerp(look, k); camera.position.copy(camPos);
  if (G.state === 'goal') shake = Math.min(0.22, shake + dt * 0.5);
  shake = Math.max(0, shake - dt * 0.35);
  if (shake > 0.005) {
    const t = performance.now() / 1000; camera.position.x += Math.sin(t * 31) * shake * 0.14; camera.position.y += Math.sin(t * 37 + 1) * shake * 0.1;
  }
  camera.lookAt(camLook);
}
function updateReferee(dt) {
  if (!referee) return;
  const cardOn = G.cardT > 0 && G.lastCard; let tx, tz;
  if (cardOn && G.lastCard.player) {
    tx = G.lastCard.player.x - 1.6; tz = G.lastCard.player.z + 1.8;
  } else if (G.shotMode === 'cup') {
    tx = 23.5; tz = 6.5;
  } else if (G.shotMode === 'kickoff') {
    tx = 2.2; tz = 3.6;
  } else {
    tx = clamp(ball.x * 0.45, -24, 24); tz = (ball.z >= 0 ? -1 : 1) * 7.5;
  }
  const dx = tx - refState.x, dz = tz - refState.z; const d = Math.hypot(dx, dz); const sp = G.shotMode ? 0 : clamp(d * 1.4, 0, 5.2);
  if (d > 0.1 && !G.shotMode) {
    refState.x += (dx / d) * sp * dt; refState.z += (dz / d) * sp * dt; refState.dirX = dx / d; refState.dirZ = dz / d;
  } else if (G.shotMode) {
    refState.x = tx; refState.z = tz; refState.dirX = ball.x - tx; refState.dirZ = ball.z - tz;
    const l = Math.hypot(refState.dirX, refState.dirZ) || 1; refState.dirX /= l; refState.dirZ /= l;
  }
  refState.speed = sp;
  syncReferee(referee, refState.x, refState.z, refState.dirX, refState.dirZ, sp, dt,
    cardOn ? G.lastCard.color : null);
}
function grassTriggers() {
  for (const p of G.players) {
    if (p.slideT > 0 && !p._slid) { burstGrass(p.x, p.z, 1.3); p._slid = true; }
    if (p.slideT <= 0) p._slid = false;
  }
  if (prevBallOwner && !ball.owner && ballSpeed() > 9) {
    burstGrass(ball.x, ball.z, 0.85);
  }
  prevBallOwner = ball.owner;
}
function wireMenu() {
  const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', () => { initAudio(); fn(); }); };
  on('menu-quick', () => startMatch('quick')); on('menu-cup', () => startCup()); on('menu-duel', () => startDuel(false));
  on('btn-menu', () => { G.state = 'menu'; say('Pick a mode to play.'); });
  on('btn-sound', (e) => {
    const btn = document.getElementById('btn-sound'); const nowMuted = btn.dataset.muted !== '1';
    btn.dataset.muted = nowMuted ? '1' : '0'; btn.textContent = nowMuted ? 'Sound ✕' : 'Sound ✓'; setMuted(nowMuted);
  });
  document.querySelectorAll('[data-half]').forEach((b) => {
    b.addEventListener('click', () => {
      G.halfLen = Number(b.dataset.half); document.querySelectorAll('[data-half]').forEach((x) => x.classList.toggle('sel', x === b));
    });
  });
  document.querySelectorAll('[data-weather]').forEach((b) => {
    b.addEventListener('click', () => {
      G.weather = b.dataset.weather; window.__GK_WEATHER = G.weather; setWeather(scene, G.weather);
      document.querySelectorAll('[data-weather]').forEach((x) => x.classList.toggle('sel', x === b));
    });
  });
  document.querySelectorAll('[data-diff]').forEach((b) => {
    b.addEventListener('click', () => {
      G.diffIdx = Number(b.dataset.diff); document.querySelectorAll('[data-diff]').forEach((x) => x.classList.toggle('sel', x === b));
    });
  });
  on('menu-continue', () => { if (hasCupSave()) loadCupSave(); });
}
function runTest() {
  const log = []; const errors = []; window.addEventListener('error', (e) => errors.push(String(e.message))); G.halfLen = 5; startMatch('quick');
  log.push('match started'); let botT = 0; let phase = 'match'; let duelWait = 0;
  const iv = setInterval(() => {
    try {
      if (phase === 'match') {
        botT += 0.25; const carrier = ball.owner;
        if (carrier && carrier.team === 'garuda' && G.state === 'freekick') {
          hooks.onShoot(carrier, 0.8, 0.2, 2.4); G.state = 'play'; log.push('bot free kick taken');
        }
        if (carrier && carrier.team === 'garuda' && G.state === 'play') {
          const distGoal = Math.hypot(PITCH.length / 2 - carrier.x, carrier.z);
          if (distGoal < 17) { hooks.onShoot(carrier, 0.8, 0.3, 2.4); log.push('bot shot'); }
          else if (botT > 1.2) {
            const mates = G.players.filter((p) => p.team === 'garuda' && p !== carrier && p.role !== 'GK');
            mates.sort((a, b) => b.x - a.x); hooks.onPass(carrier, mates[0], Math.random() < 0.4); botT = 0; log.push('bot pass');
          }
        }
        if (G.state === 'fulltime') {
          log.push(`fulltime ${G.score.garuda}-${G.score.rival} shots ${G.stats.shots.garuda + G.stats.shots.rival}`);
          phase = 'duel'; startDuel(false); log.push('duel started');
        }
      } else if (phase === 'duel') {
        duelWait += 0.25;
        if (duelWait > 0.5 && G.duel && !G.duel.resolved) {
          import('./08-match.js').then((m) => m.duelShoot(2.6, 1.9, 0.75, 0.4)); log.push('duel shot taken');
        }
        if (G.duel && (G.duel.shots >= 1) && G.state === 'duel-keep') {
          phase = 'done'; const pass = errors.length === 0;
          window.__GK_TEST = { pass, log, errors, score: { ...G.score } };
          log.push('duel resolved, keeper phase reached');
        }
        if (duelWait > 12) {
          window.__GK_TEST = { pass: false, log, errors: [...errors, 'duel timeout'] };
          phase = 'done';
        }
      }
      if (phase === 'done') clearInterval(iv);
    } catch (err) {
      window.__GK_TEST = { pass: false, log, errors: [...errors, String(err && err.message)] };
      clearInterval(iv);
    }
  }, 250);
  setTimeout(() => {
    if (!window.__GK_TEST) window.__GK_TEST = { pass: false, log, errors: [...errors, 'match timeout'] };
  }, 240000);
}
function init() {
  const canvas = document.getElementById('game');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(testMode ? 0.6 : shotName || stripMode ? 1.75 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight); renderer.shadowMap.enabled = !testMode;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06; renderer.outputColorSpace = THREE.SRGBColorSpace; window.__GK_WEATHER = G.weather;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
  const hemi = new THREE.HemisphereLight(0xa8c4e8, 0x1e4028, 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc98a, 2.3); sun.position.set(-52, 19, 34); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45; sun.shadow.camera.far = 180; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);
  const fill = new THREE.DirectionalLight(0x8fb4e8, 0.35); fill.position.set(34, 24, -28); scene.add(fill);
  for (const sx of [-1, 1]) {
    const spot = new THREE.SpotLight(0xfff2cf, 0.55, 160, 0.62, 0.7, 0);
    spot.position.set(sx * 46, 26, sx * -30); spot.target.position.set(0, 0, 0); scene.add(spot); scene.add(spot.target);
  }
  buildWorld(scene, G.weather); G.players = createTeams(scene); referee = buildReferee(scene); trophy = buildTrophy(scene);
  buildBall(scene); buildConfetti(); buildIndicators(); bindHud(); bindInput(canvas); wireMenu();
  G.onEvent = (kind) => { if (kind === 'confetti') burstConfetti(); };
  if (shotName === 'faces') {
    document.querySelectorAll('.panel, #banner, #bottom-centre, #left-bottom, #top-buttons, #joystick, #vignette, #menu')
      .forEach((e) => { e.style.display = 'none'; });
  }
  if (shotName) {
    stageShot(shotName, seed);
    if (shotName === 'cup') burstConfetti(makeRng(seed * 31 + 7));
    if (trophy) trophy.visible = shotName === 'cup';
    for (const p of G.players) syncPlayerMesh(p, 0.016);
    syncBallMesh(0.016); updateReferee(0.016);
  } else if (stripMode) {
    startMatch('quick'); G.state = 'play'; G.bannerT = 0; const fw = G.players.find((p) => p.id === 'garuda-6');
    fw.x = -14; fw.z = -2; fw.dirX = 1; fw.dirZ = 0.05; fw.speed = 7.6; ball.owner = fw; ball.lastTouch = fw;
    ball.x = fw.x + 0.45; ball.z = fw.z; ball.y = 0.15; const gk = G.players.find((p) => p.id === 'rival-0');
    gk.x = PITCH.length / 2 - 1.2; gk.z = 0.4; gk.dirX = -1; gk.dirZ = 0; const df = G.players.find((p) => p.id === 'rival-2');
    df.x = 6; df.z = -5; df.dirX = -1; df.dirZ = 0.2; df.speed = 5; say('Fluidity strip — sprint, plant, strike.'); window.__GK_FRAME = 0;
  } else if (testMode) {
    runTest();
  } else {
    G.state = 'menu'; startMatch('quick'); G.state = 'menu'; say('Pick a mode: Quick Match, Nusantara Cup, or Penalty Duel.');
  }
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
  });
  requestAnimationFrame(loop);
}
function loop(now) {
  requestAnimationFrame(loop); const dtRaw = Math.min(0.05, (now - lastTime) / 1000 || 0.016); lastTime = now; const t = now / 1000;
  if (stripMode) {
    const dtF = 1 / 30; stripFrame++; window.__GK_FRAME = stripFrame; const fw = G.players.find((p) => p.id === 'garuda-6');
    if (stripFrame < 50) {
      fw.x += 7.6 * dtF; fw.speed = 7.6; ball.x = fw.x + 0.45; ball.z = fw.z; ball.y = 0.15; ball.owner = fw;
    } else if (stripFrame === 50) {
      hooks.onShoot(fw, 0.82, 0.35, 2.2); burstGrass(ball.x, ball.z, 1);
    } else {
      fw.speed = Math.max(0, fw.speed - dtF * 4); fw.kickT = Math.max(0, fw.kickT - dtF);
      ball.x += ball.vx * dtF; ball.z += ball.vz * dtF; ball.y = Math.max(0.15, ball.y + ball.vy * dtF); ball.vy -= 9.8 * dtF;
    }
    const df = G.players.find((p) => p.id === 'rival-2'); df.x -= 3.4 * dtF; df.speed = 3.4;
    for (const p of G.players) syncPlayerMesh(p, dtF);
    syncBallMesh(dtF); updateGrass(dtF); updateCrowd(t, dtF); updateWorldFx(t, dtF); updateReferee(dtF);
  } else if (G.shotMode) {
    for (const p of G.players) syncPlayerMesh(p, 0);
    syncBallMesh(0); updateCrowd(2.4, 0.016); updateWorldFx(2.4, 0); updateGrass(0); updateConfetti(0.016, true); updateIndicators(2.4); updateReferee(0);
  } else {
    const speed = testMode ? 9 : 1; const dt = dtRaw * speed; updateControl(dt); tickMatch(dt);
    for (const p of G.players) syncPlayerMesh(p, dt);
    if (framesRendered % 3 === 0) updateCrowd(t, dt * 3);
    updateWorldFx(t, dt); grassTriggers(); updateGrass(dt); updateRain(dt); updateConfetti(dt); updateIndicators(t); updateReferee(dt);
    if (trophy) trophy.visible = !!(G.cup && G.cup.champion === 'Garuda Nusantara');
  }
  if (ball.owner && G.charge && G.charge.active) ball.owner.focusT = 0.25;
  if (G.state === 'duel' && ball.owner) ball.owner.focusT = 0.25;
  for (const p of G.players) {
    if (p.role === 'GK' && ball.owner && ball.owner.team !== p.team) p.focusT = 0.25;
  }
  updateCamera(dtRaw); updateHud();
  window.__GK_STATE = { state: G.state, clock: Math.round(G.clock * 10) / 10, half: G.half, score: { ...G.score }, owner: ball.owner ? ball.owner.id : null, bx: Math.round(ball.x), bz: Math.round(ball.z) };
  renderer.render(scene, camera); framesRendered++;
  if (framesRendered === 12) window.__GK_READY = true;
}
init();
