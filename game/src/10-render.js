// GARUDA KICKOFF — 10-render.js
// Renderer and presentation: Three.js scene with ACES tone mapping and soft
// shadows, broadcast/penalty/replay cameras, confetti bursts, the duel
// reticle, offside line and pass-lane indicators, menu wiring, the fixed-
// step main loop, and the ?test=1 automated playthrough used for QC.

import * as THREE from 'three';
import { PITCH, MATCH, clamp, makeRng } from './01-config.js';
import { buildWorld, updateCrowd, updateRain, setWeather } from './03-world.js';
import { createTeams, syncPlayerMesh } from './04-players.js';
import { buildBall, ball, syncBallMesh } from './05-ball.js';
import { G, tickMatch, startMatch, startCup, startDuel, hooks, say } from './08-match.js';
import { bindInput, updateControl } from './07-input.js';
import { bindHud, updateHud } from './09-hud.js';
import { stageShot } from './11-shots.js';
import { initAudio, setMuted } from './02-audio.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1);
const testMode = params.get('test') === '1';

let renderer, scene, camera;
let confetti = null, confettiData = [], confettiT = 99;
let reticle = null, offsideLine = null, passLane = null;
let camPos = new THREE.Vector3(0, 30, 46);
let camLook = new THREE.Vector3(0, 0, 0);
let lastTime = 0;
let framesRendered = 0;

function buildConfetti() {
  const COUNT = 320;
  const geo = new THREE.PlaneGeometry(0.22, 0.14);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: false });
  confetti = new THREE.InstancedMesh(geo, mat, COUNT);
  const colors = [0xf2b83b, 0x35d3e6, 0xff5a6e, 0xf5f0e6, 0x37d67a];
  const color = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    color.setHex(colors[i % colors.length]);
    confetti.setColorAt(i, color);
  }
  confetti.visible = false;
  scene.add(confetti);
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
  confettiT = 0;
  confetti.visible = true;
}

function updateConfetti(dt, frozen = false) {
  if (!confetti || !confetti.visible) return;
  if (!frozen) confettiT += dt;
  if (confettiT > 4.5) { confetti.visible = false; return; }
  const dummy = new THREE.Object3D();
  confettiData.forEach((c, i) => {
    const t = frozen ? 1.1 : confettiT;
    dummy.position.set(c.x + c.vx * t, Math.max(0.2, c.y + c.vy * t), c.z + c.vz * t);
    dummy.rotation.set(c.rot + c.vr * t, c.rot * 1.7 + c.vr * t, c.rot);
    dummy.updateMatrix();
    confetti.setMatrixAt(i, dummy.matrix);
  });
  confetti.instanceMatrix.needsUpdate = true;
}

function buildIndicators() {
  // Duel reticle: pulsing ring on the goal plane.
  reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.58, 28),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
  );
  reticle.visible = false;
  scene.add(reticle);
  // Offside line across the pitch at the last defender.
  offsideLine = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, PITCH.width),
    new THREE.MeshBasicMaterial({ color: 0xffc93e, transparent: true, opacity: 0.5 }),
  );
  offsideLine.rotation.x = -Math.PI / 2;
  offsideLine.position.y = 0.04;
  offsideLine.visible = false;
  scene.add(offsideLine);
  // Pass-lane arrow from the carrier to the best target.
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  passLane = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x7fe3ee, transparent: true, opacity: 0.85 }));
  passLane.visible = false;
  scene.add(passLane);
}

function updateIndicators(t) {
  const closeCam = G.state === 'duel' || G.state === 'duel-keep' || G.cameraMode === 'penalty' || G.cameraMode === 'keep';
  for (const p of G.players) {
    if (closeCam) { p.model.tag.visible = false; p.model.stamina.visible = false; }
  }
  // Reticle in duel / free-kick aiming.
  const aiming = G.state === 'duel' || G.state === 'freekick';
  reticle.visible = !!aiming;
  if (aiming) {
    const gx = PITCH.length / 2;
    const az = G.state === 'duel' && G.duel ? G.duel.aimX : 2.4;
    const ay = G.state === 'duel' && G.duel ? G.duel.aimY : 1.8;
    reticle.position.set(gx - 0.15, ay, az);
    reticle.rotation.y = -Math.PI / 2;
    const s = 1 + Math.sin(t * 5) * 0.12;
    reticle.scale.set(s, s, 1);
  }
  // Offside line + pass lane while Garuda attacks.
  const garudaBall = ball.owner && ball.owner.team === 'garuda';
  offsideLine.visible = !!garudaBall && G.state === 'play';
  passLane.visible = !!garudaBall && G.state === 'play';
  if (garudaBall) {
    const defs = G.players.filter((p) => p.team === 'rival' && p.role !== 'GK' && !p.sentOff)
      .map((p) => p.x).sort((a, b) => b - a);
    if (defs.length) offsideLine.position.x = defs[0];
    const mates = G.players.filter((p) => p.team === 'garuda' && p !== ball.owner && p.role !== 'GK' && !p.sentOff)
      .sort((a, b) => (b.x - a.x));
    if (mates.length) {
      const attr = passLane.geometry.attributes.position;
      attr.setXYZ(0, ball.x, 0.25, ball.z);
      attr.setXYZ(1, mates[0].x, 0.25, mates[0].z);
      attr.needsUpdate = true;
    }
  }
}

function cameraTarget() {
  const mode = G.shotMode ? G.cameraMode : (
    G.state === 'duel' ? 'penalty' :
    G.state === 'duel-keep' ? 'keep' :
    G.state === 'replay' ? 'replay' :
    G.state === 'menu' ? 'wide' : 'broadcast');
  switch (mode) {
    case 'wide':
      return { pos: new THREE.Vector3(0, 24, 33), look: new THREE.Vector3(0, 0, 2.5) };
    case 'attack':
      return { pos: new THREE.Vector3(ball.x - 13, 9.5, 17.5), look: new THREE.Vector3(ball.x + 7, 1, ball.z * 0.6) };
    case 'penalty':
      return { pos: new THREE.Vector3(ball.x - 8.6, 4.8, ball.z + 3.4), look: new THREE.Vector3(PITCH.length / 2, 1.1, 0) };
    case 'keep':
      return { pos: new THREE.Vector3(-PITCH.length / 2 - 3.2, 3.4, 0), look: new THREE.Vector3(ball.x, 1, ball.z) };
    case 'replay':
      return { pos: new THREE.Vector3(ball.x - 4, 4.2, 19), look: new THREE.Vector3(ball.x, 1, ball.z) };
    case 'cup':
      return { pos: new THREE.Vector3(16, 14, 30), look: new THREE.Vector3(26, 0.5, 0) };
    default: {
      const fx = clamp(ball.x * 0.55, -20, 20);
      return { pos: new THREE.Vector3(fx, 19, 27), look: new THREE.Vector3(ball.x * 0.75, 0, ball.z * 0.35) };
    }
  }
}

function updateCamera(dt) {
  const { pos, look } = cameraTarget();
  const wantFov = (G.shotMode === 'kickoff' || G.state === 'menu') ? 56 : 50;
  if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
  const k = G.shotMode ? 1 : Math.min(1, dt * 3.2);
  camPos.lerp(pos, k);
  camLook.lerp(look, k);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

function wireMenu() {
  const on = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', () => { initAudio(); fn(); }); };
  on('menu-quick', () => startMatch('quick'));
  on('menu-cup', () => startCup());
  on('menu-duel', () => startDuel(false));
  on('btn-menu', () => { G.state = 'menu'; say('Pick a mode to play.'); });
  on('btn-sound', (e) => {
    const btn = document.getElementById('btn-sound');
    const nowMuted = btn.dataset.muted !== '1';
    btn.dataset.muted = nowMuted ? '1' : '0';
    btn.textContent = nowMuted ? 'Sound ✕' : 'Sound ✓';
    setMuted(nowMuted);
  });
  document.querySelectorAll('[data-half]').forEach((b) => {
    b.addEventListener('click', () => {
      G.halfLen = Number(b.dataset.half);
      document.querySelectorAll('[data-half]').forEach((x) => x.classList.toggle('sel', x === b));
    });
  });
  document.querySelectorAll('[data-weather]').forEach((b) => {
    b.addEventListener('click', () => {
      G.weather = b.dataset.weather;
      setWeather(scene, G.weather);
      document.querySelectorAll('[data-weather]').forEach((x) => x.classList.toggle('sel', x === b));
    });
  });
}

// Automated playthrough for QC (?test=1): an AI-driven Garuda plays a short
// match to full time, then a duel shot is taken and resolved.
function runTest() {
  const log = [];
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));
  G.halfLen = 5;
  startMatch('quick');
  log.push('match started');
  let botT = 0;
  let phase = 'match';
  let duelWait = 0;
  const iv = setInterval(() => {
    try {
      if (phase === 'match') {
        botT += 0.25;
        const carrier = ball.owner;
        if (carrier && carrier.team === 'garuda' && G.state === 'freekick') {
          hooks.onShoot(carrier, 0.8, 0.2, 2.4);
          G.state = 'play';
          log.push('bot free kick taken');
        }
        if (carrier && carrier.team === 'garuda' && G.state === 'play') {
          const distGoal = Math.hypot(PITCH.length / 2 - carrier.x, carrier.z);
          if (distGoal < 17) { hooks.onShoot(carrier, 0.8, 0.3, 2.4); log.push('bot shot'); }
          else if (botT > 1.2) {
            const mates = G.players.filter((p) => p.team === 'garuda' && p !== carrier && p.role !== 'GK');
            mates.sort((a, b) => b.x - a.x);
            hooks.onPass(carrier, mates[0], Math.random() < 0.4);
            botT = 0;
            log.push('bot pass');
          }
        }
        if (G.state === 'fulltime') {
          log.push(`fulltime ${G.score.garuda}-${G.score.rival} shots ${G.stats.shots.garuda + G.stats.shots.rival}`);
          phase = 'duel';
          startDuel(false);
          log.push('duel started');
        }
      } else if (phase === 'duel') {
        duelWait += 0.25;
        if (duelWait > 0.5 && G.duel && !G.duel.resolved) {
          import('./08-match.js').then((m) => m.duelShoot(2.6, 1.9, 0.75, 0.4));
          log.push('duel shot taken');
        }
        if (G.duel && (G.duel.shots >= 1) && G.state === 'duel-keep') {
          phase = 'done';
          const pass = errors.length === 0;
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
  renderer.setPixelRatio(testMode ? 0.6 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = !testMode;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);

  const hemi = new THREE.HemisphereLight(0xbdd8ff, 0x2c5c33, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe9c4, 1.9);
  sun.position.set(-30, 42, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -55; sun.shadow.camera.right = 55;
  sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fc4ff, 0.5);
  fill.position.set(34, 20, -28);
  scene.add(fill);

  buildWorld(scene, G.weather);
  G.players = createTeams(scene);
  buildBall(scene);
  buildConfetti();
  buildIndicators();
  bindHud();
  bindInput(canvas);
  wireMenu();
  G.onEvent = (kind) => { if (kind === 'confetti') burstConfetti(); };

  if (shotName) {
    stageShot(shotName, seed);
    if (shotName === 'cup') burstConfetti(makeRng(seed * 31 + 7));
    // Settle staged animations to a readable pose.
    for (const p of G.players) syncPlayerMesh(p, 0.016);
    syncBallMesh(0.016);
  } else if (testMode) {
    runTest();
  } else {
    G.state = 'menu';
    startMatch('quick');
    G.state = 'menu';
    say('Pick a mode: Quick Match, Nusantara Cup, or Penalty Duel.');
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  requestAnimationFrame(loop);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dtRaw = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  const t = now / 1000;
  if (G.shotMode) {
    // Frozen staging: sync meshes once per frame, gentle crowd, no rules.
    for (const p of G.players) syncPlayerMesh(p, 0);
    syncBallMesh(0);
    updateCrowd(2.4, 0.016);
    updateConfetti(0.016, true);
    updateIndicators(2.4);
  } else {
    const speed = testMode ? 9 : 1;
    const dt = dtRaw * speed;
    updateControl(dt);
    tickMatch(dt);
    for (const p of G.players) syncPlayerMesh(p, dt);
    if (framesRendered % 3 === 0) updateCrowd(t, dt * 3);
    updateRain(dt);
    updateConfetti(dt);
    updateIndicators(t);
  }
  updateCamera(dtRaw);
  updateHud();
  window.__GK_STATE = { state: G.state, clock: Math.round(G.clock * 10) / 10, half: G.half, score: { ...G.score }, owner: ball.owner ? ball.owner.id : null, bx: Math.round(ball.x), bz: Math.round(ball.z) };
  renderer.render(scene, camera);
  framesRendered++;
  if (framesRendered === 12) window.__GK_READY = true;
}

init();
