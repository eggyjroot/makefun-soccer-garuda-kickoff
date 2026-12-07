// GARUDA KICKOFF — 08-match.js: match engine, cards, Momentum Wave, cup, Penalty Duel, replays.

import { PITCH, MATCH, DIFFICULTY, CUP_CLUBS, clamp, dist2 } from './01-config.js';
import { ball, placeBall, kickBall, stepBall, ballSpeed, BALL_R } from './05-ball.js';
import { resetPositions, setActiveVisual } from './04-players.js';
import { attackDir, goalX, ownGoalX, updateAI, integrate, laneBlocked } from './06-ai.js';
import { whistle, kickSound, thudSound, goalRoar, saveSound, setCrowdLevel } from './02-audio.js';
import { exciteCrowd } from './03-world.js';

export const G = {
  state: 'menu',           // menu|countdown|play|goal|replay|halftime|fulltime|freekick|duel|duel-keep|shot
  mode: 'quick',           // quick|cup|duel
  players: [],
  activeId: null,
  score: { garuda: 0, rival: 0 },
  clock: 0, half: 1, halfLen: MATCH.defaultHalf,
  momentum: 0,             // -1 rival .. +1 garuda; |1| = golden next shot
  crowd: 0.25,
  charge: { active: false, power: 0, curve: 0 },
  stats: null,
  commentary: 'Welcome to Nusantara Stadium!',
  banner: '', bannerSub: '', bannerT: 0,
  stateT: 0,
  kickoffTeam: 'garuda',
  lastScorer: null,
  diffIdx: 0,              // quick-match AI difficulty: 0 Amateur, 1 Pro, 2 Legend
  celebStyle: 0,           // 0 knee slide, 1 arms wide, 2 jump spin (keys 1/2/3)
  lastCard: null,          // { player, color } shown by render while cardT > 0
  cardT: 0,
  difficulty: DIFFICULTY[0],
  cupStage: 0,
  cup: null,               // { results: [], champion: null }
  duel: null,              // penalty duel state
  freekick: null,          // { team, x, z, wall: [] }
  replay: { frames: [], t: 0, playing: false },
  passTarget: null,
  shotMode: null,
  weather: 'dusk',
  onEvent: null,           // render hook: confetti etc.
  testLog: [],
};

function freshStats() {
  return {
    shots: { garuda: 0, rival: 0 }, onTarget: { garuda: 0, rival: 0 },
    passes: { garuda: 0, rival: 0 }, tackles: { garuda: 0, rival: 0 },
    saves: { garuda: 0, rival: 0 }, possession: { garuda: 0, rival: 0 },
    xg: { garuda: 0, rival: 0 },
    scorers: [],
  };
}

export function say(text) { G.commentary = text; }

// Player rating (default 6.5, clamped 4..10) and broadcast line rotation.
function rate(p, d) { if (p) p.rating = clamp((p.rating ?? 6.5) + d, 4, 10); }
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const SHOT_LINES = [
  (n) => `${n} lets fly!`,
  (n) => `${n} pulls the trigger!`,
  (n) => `Struck by ${n} — the crowd rises!`,
  (n) => `${n} goes for goal!`,
];
const POST_LINES = ['Off the post! So close!', 'Rattles the woodwork!', 'Off the upright — inches away!'];
const SAVE_LINES = [
  (n) => `What a save by ${n}!`,
  (n) => `${n} gets down brilliantly!`,
  (n) => `Denied by ${n} — superb reflexes!`,
  (n) => `${n} palms it away!`,
];
export function showBanner(main, sub = '', seconds = 2.2) {
  G.banner = main; G.bannerSub = sub; G.bannerT = seconds;
}
export function activePlayer() { return G.players.find((p) => p.id === G.activeId) || null; }
export function teamPlayers(team) { return G.players.filter((p) => p.team === team && !p.sentOff); }

function nearestToBall(team, excludeGk = true) {
  let best = null, bd = Infinity;
  for (const p of teamPlayers(team)) {
    if (excludeGk && p.role === 'GK') continue;
    const d = dist2(p.x, p.z, ball.x, ball.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function switchTo(p) {
  if (!p) return;
  G.activeId = p.id;
  setActiveVisual(G.players, p.id);
}

export function autoSwitch() {
  if (ball.owner && ball.owner.team === 'garuda') { switchTo(ball.owner); return; }
  switchTo(nearestToBall('garuda'));
}

// ---- Momentum Wave -------------------------------------------------------
function addMomentum(team, amount) {
  const s = team === 'garuda' ? 1 : -1;
  G.momentum = clamp(G.momentum + s * amount, -1, 1);
  G.crowd = clamp(G.crowd + amount * 0.7, 0.12, 1);
}

// ---- Actions (hooks used by input + AI) ----------------------------------
export const hooks = {
  onPass(p, mate, through = false) {
    if (ball.owner !== p || !mate) return;
    const dir = attackDir(p.team);
    const lead = through ? 1.1 : 0.35;
    const tx = mate.x + mate.vx * lead + (through ? dir * 5 : 0);
    const tz = mate.z + mate.vz * lead;
    // Offside check on through balls: receiver beyond the last defender.
    if (through) {
      const defs = teamPlayers(p.team === 'garuda' ? 'rival' : 'garuda')
        .filter((q) => q.role !== 'GK')
        .map((q) => q.x * dir).sort((a, b) => b - a);
      const line = defs[0] ?? 0;
      if (mate.x * dir > line + 0.5 && mate.x * dir > 0) {
        whistle(1);
        say(`Offside! ${mate.name} was beyond the last defender.`);
        showBanner('OFFSIDE', `${mate.name} caught beyond the line`, 1.6);
        restartFreeKick(p.team === 'garuda' ? 'rival' : 'garuda', mate.x, mate.z);
        return;
      }
    }
    const dx = tx - ball.x, dz = tz - ball.z;
    const d = Math.hypot(dx, dz) || 1;
    const speed = clamp(d * 1.6, 8, through ? MATCH.throughSpeed + 4 : MATCH.passSpeed + 3);
    kickBall((dx / d) * speed, 0, (dz / d) * speed, 0);
    ball.lastTouch = p;
    G.passTarget = mate;
    p.kickT = 0.32;
    G.stats.passes[p.team]++;
    rate(p, through ? 0.05 : 0.02);
    addMomentum(p.team, through ? 0.05 : 0.02);
    kickSound(0.3);
    if (through) say(`Through ball splits the defence — ${mate.name} is away!`);
    if (mate.team === 'garuda') switchTo(mate);
  },

  onShoot(p, power, curve, aimZ) {
    if (ball.owner !== p) return;
    const dir = attackDir(p.team);
    const gx = goalX(p.team);
    const golden = (p.team === 'garuda' && G.momentum >= 0.99) || (p.team === 'rival' && G.momentum <= -0.99);
    const dist = Math.hypot(gx - ball.x, aimZ - ball.z);
    const speed = 12 + power * (MATCH.shotMaxSpeed - 12) + (golden ? 3 : 0);
    const flightT = Math.max(0.25, dist / speed);
    const vy = clamp(0.5 * MATCH.gravity * flightT * (0.35 + power * 0.5), 1.2, 7.5);
    const dx = gx - ball.x, dz = aimZ - ball.z;
    const d = Math.hypot(dx, dz) || 1;
    kickBall((dx / d) * speed, vy, (dz / d) * speed, curve * 1.6, golden);
    ball.lastTouch = p;
    G.passTarget = null;
    p.kickT = 0.32;
    G.stats.shots[p.team]++;
    const onTarget = Math.abs(aimZ) < PITCH.goalWidth / 2;
    if (onTarget) G.stats.onTarget[p.team]++;
    // Expected goals: logistic model on distance + goal-mouth angle + aim.
    const hw = PITCH.goalWidth / 2;
    const shotDist = Math.hypot(gx - ball.x, ball.z);
    const ang = Math.abs(Math.atan2(hw - ball.z, gx - ball.x) - Math.atan2(-hw - ball.z, gx - ball.x));
    const logit = 1.9 - 0.16 * shotDist + 2.2 * ang + (onTarget ? 0.5 : -0.6);
    const xg = clamp(1 / (1 + Math.exp(-logit)), 0.01, 0.95);
    G.stats.xg[p.team] += xg;
    rate(p, xg * 0.4 + (onTarget ? 0.08 : 0));
    addMomentum(p.team, 0.08);
    kickSound(0.4 + power * 0.6);
    if (golden) { say('MOMENTUM WAVE! A golden strike from ' + p.name + '!'); G.momentum = p.team === 'garuda' ? 0.3 : -0.3; }
    else say(pick(SHOT_LINES)(p.name));
  },

  onLob(p) {
    if (ball.owner !== p) return;
    const mates = teamPlayers(p.team).filter((q) => q !== p && q.role !== 'GK');
    const mate = mates.sort((a, b) => (b.x - a.x) * attackDir(p.team))[0];
    if (!mate) return;
    const dx = mate.x - ball.x, dz = mate.z - ball.z;
    const d = Math.hypot(dx, dz) || 1;
    const t = clamp(d / 11, 0.5, 1.6);
    kickBall(dx / t, 0.5 * MATCH.gravity * t, dz / t, 0);
    ball.lastTouch = p;
    G.passTarget = mate;
    p.kickT = 0.32;
    G.stats.passes[p.team]++;
    kickSound(0.5);
    say(`${p.name} lifts a cross toward ${mate.name}!`);
    if (mate.team === 'garuda') switchTo(mate);
  },

  onTackle(p) {
    if (!ball.owner || ball.owner === p) return;
    const carrier = ball.owner;
    const d = Math.hypot(p.x - carrier.x, p.z - carrier.z);
    p.slideT = 0.55;
    const slideDir = Math.atan2(carrier.x - p.x, carrier.z - p.z);
    p.vx = Math.sin(slideDir) * 6.5;
    p.vz = Math.cos(slideDir) * 6.5;
    thudSound();
    const clean = d < MATCH.tackleRange && Math.random() < 0.78;
    if (clean) {
      ball.owner = p;
      ball.lastTouch = p;
      carrier.stunT = 0.5;
      G.stats.tackles[p.team]++;
      rate(p, 0.15);
      addMomentum(p.team, 0.06);
      say(`${p.name} wins it cleanly!`);
      if (p.team === 'garuda') switchTo(p);
    } else if (d < MATCH.tackleRange + 0.9) {
      // Late slide: foul. In the box it is a penalty.
      carrier.stunT = 0.8;
      p.yellow++;
      rate(p, -0.3);
      G.lastCard = { player: p, color: p.yellow >= 2 ? 'red' : 'yellow' };
      G.cardT = 2.6;
      const inBox = Math.abs(carrier.x) > PITCH.length / 2 - PITCH.boxDepth && Math.abs(carrier.z) < PITCH.boxWidth / 2;
      whistle(1);
      if (p.yellow >= 2) {
        p.sentOff = true;
        rate(p, -0.8);
        showBanner('RED CARD', `${p.name} is sent off!`, 2.2);
        say(`Second yellow — ${p.name} walks!`);
      } else {
        showBanner('FOUL', `Late slide by ${p.name} — yellow card`, 1.8);
        say(`The referee books ${p.name} for a late slide.`);
      }
      if (inBox) startPenaltyKick(carrier.team, p);
      else restartFreeKick(carrier.team, carrier.x, carrier.z, true);
    } else {
      say(`${p.name} slides in and misses!`);
    }
  },

  onKeeperDive() { /* animation handled in players; sound on save */ },

  onKeeperClaim(p) {
    ball.owner = p;
    ball.lastTouch = p;
    G.passTarget = null;
    say(`${p.name} gathers it safely.`);
    // Keeper distributes to a defender after a beat.
    setTimeout(() => {
      if (ball.owner !== p || G.state !== 'play') return;
      const mates = teamPlayers(p.team).filter((q) => q.role === 'DF');
      if (mates.length) hooks.onPass(p, mates[Math.floor(Math.random() * mates.length)], false);
    }, 650);
  },
};

// ---- Restarts -------------------------------------------------------------
function kickoff(team) {
  for (const p of G.players) p.mood = null;
  resetPositions(G.players, team);
  placeBall(0, 0);
  const fw = G.players.find((p) => p.team === team && p.role === 'FW');
  ball.owner = fw;
  ball.lastTouch = fw;
  G.passTarget = null;
  if (team === 'garuda') switchTo(fw);
  else autoSwitch();
  G.state = 'countdown';
  G.stateT = 1.1;
  say(team === 'garuda' ? 'Garuda to kick off.' : 'Rival to kick off.');
}

function restartThrowIn(team, x, z) {
  const p = nearestToBall(team) || teamPlayers(team)[1];
  placeBall(clamp(x, -PITCH.length / 2 + 1, PITCH.length / 2 - 1), Math.sign(z || 1) * (PITCH.width / 2 - 0.6));
  p.x = ball.x; p.z = ball.z - Math.sign(z || 1) * 0.8;
  ball.owner = p; ball.lastTouch = p;
  say(`Throw-in to ${team === 'garuda' ? 'Garuda' : 'Rival'}.`);
  if (team === 'garuda') switchTo(p); else autoSwitch();
}

function restartGoalKick(team) {
  const gk = G.players.find((p) => p.team === team && p.role === 'GK');
  placeBall(ownGoalX(team) + attackDir(team) * 5, 0);
  ball.owner = gk; ball.lastTouch = gk;
  say(`Goal kick — ${gk.name} to restart.`);
  setTimeout(() => {
    if (ball.owner === gk && G.state === 'play') {
      const mates = teamPlayers(team).filter((q) => q.role === 'MF');
      if (mates.length) hooks.onPass(gk, mates[1] || mates[0], false);
    }
  }, 700);
  autoSwitch();
}

function restartCorner(team, side) {
  const gx = goalX(team);
  placeBall(gx - attackDir(team) * 0.8, side * (PITCH.width / 2 - 0.8));
  const taker = nearestToBall(team);
  taker.x = ball.x - attackDir(team) * 1.2;
  taker.z = ball.z - side * 1.2;
  ball.owner = taker; ball.lastTouch = taker;
  say(`Corner to ${team === 'garuda' ? 'Garuda' : 'Rival'}!`);
  if (team === 'garuda') switchTo(taker); else autoSwitch();
}

export function restartFreeKick(team, x, z, withWall = false) {
  placeBall(clamp(x, -PITCH.length / 2 + 2, PITCH.length / 2 - 2), clamp(z, -PITCH.width / 2 + 2, PITCH.width / 2 - 2));
  const taker = nearestToBall(team);
  taker.x = ball.x - attackDir(team) * 1.4;
  taker.z = ball.z;
  ball.owner = taker; ball.lastTouch = taker;
  G.freekick = { team, x: ball.x, z: ball.z, wall: [] };
  if (withWall) {
    const dir = attackDir(team);
    const defs = teamPlayers(team === 'garuda' ? 'rival' : 'garuda')
      .filter((q) => q.role !== 'GK')
      .sort((a, b) => dist2(a.x, a.z, ball.x, ball.z) - dist2(b.x, b.z, ball.x, ball.z))
      .slice(0, 3);
    defs.forEach((d, i) => {
      d.x = ball.x + dir * 6.5;
      d.z = ball.z + (i - 1) * 1.1;
      d.dirX = -dir; d.dirZ = 0;
      G.freekick.wall.push(d.id);
    });
    say('Free kick — the wall of three sets itself.');
  }
  if (team === 'garuda') { switchTo(taker); G.state = 'freekick'; G.stateT = 0; }
  else {
    G.state = 'play';
    setTimeout(() => { if (ball.owner === taker) hooks.onShoot(taker, 0.75, 0.2, (Math.random() < 0.5 ? -2.4 : 2.4)); }, 900);
    autoSwitch();
  }
}

// ---- Penalty kick (in-match) and Penalty Duel -----------------------------
function startPenaltyKick(team, _fouler) {
  const gx = goalX(team);
  const dir = attackDir(team);
  placeBall(gx - dir * PITCH.spotDist, 0);
  const taker = G.players.find((p) => p.team === team && p.role === 'FW');
  taker.x = ball.x - dir * 2; taker.z = 0.6;
  ball.owner = taker; ball.lastTouch = taker;
  const gk = G.players.find((p) => p.team !== team && p.role === 'GK');
  gk.x = gx - dir * 0.4; gk.z = 0;
  showBanner('PENALTY!', `${taker.name} steps up to the spot`, 2);
  say('Penalty! The keeper stares down the taker.');
  G.state = 'freekick';
  G.freekick = { team, x: ball.x, z: 0, wall: [], penalty: true };
  if (team === 'garuda') switchTo(taker);
  else setTimeout(() => { if (ball.owner === taker) hooks.onShoot(taker, 0.8, 0.1, Math.random() < 0.5 ? -2.8 : 2.8); }, 1100);
}

export function startDuel(fromCup = false) {
  G.mode = 'duel';
  G.state = 'duel';
  G.duel = {
    fromCup, round: 0, phase: 'shoot', // shoot: player shoots; keep: player keeps
    goals: 0, shots: 0, saves: 0, streak: 0,
    playerDots: [], cpuDots: [], cpuGoals: 0, cpuShots: 0,
    aimX: 0, aimY: 1.2, power: 0, charging: false, resolved: false,
    cpuAim: null, message: 'Drag to aim — release to strike. Curve the drag to bend it.',
  };
  stageDuelShot();
}

// Shootout convention: everyone not involved waits at the centre circle.
function parkAtCentre(excludeIds) {
  let i = 0;
  for (const p of G.players) {
    if (excludeIds.includes(p.id)) continue;
    p.x = -1.5 + (i % 4) * 1.1;
    p.z = -4.5 + Math.floor(i / 4) * 2.2 + (i % 2) * 0.8;
    p.dirX = 1; p.dirZ = 0; p.vx = 0; p.vz = 0;
    i++;
  }
}

function stageDuelShot() {
  const d = G.duel;
  const gx = PITCH.length / 2;
  placeBall(gx - PITCH.spotDist, 0);
  const taker = G.players.find((p) => p.team === 'garuda' && p.role === 'FW');
  taker.x = ball.x - 2; taker.z = 0.7; taker.dirX = 1; taker.dirZ = 0;
  const gk = G.players.find((p) => p.team === 'rival' && p.role === 'GK');
  gk.x = gx - 0.4; gk.z = 0; gk.diveT = 0; gk.dirX = -1; gk.dirZ = 0;
  ball.owner = taker;
  parkAtCentre([taker.id, gk.id]);
  d.resolved = false;
  d.settled = false;
  d.power = 0; d.charging = false;
  switchTo(taker);
}

function stageDuelKeep() {
  const d = G.duel;
  const gx = -PITCH.length / 2;
  placeBall(gx + PITCH.spotDist, 0);
  const taker = G.players.find((p) => p.team === 'rival' && p.role === 'FW');
  taker.x = ball.x + 2; taker.z = -0.7; taker.dirX = -1; taker.dirZ = 0;
  const gk = G.players.find((p) => p.team === 'garuda' && p.role === 'GK');
  gk.x = gx + 0.4; gk.z = 0; gk.diveT = 0; gk.dirX = 1; gk.dirZ = 0;
  ball.owner = taker;
  parkAtCentre([taker.id, gk.id]);
  d.cpuAim = { z: (Math.random() - 0.5) * 6.4, y: 0.4 + Math.random() * 1.9, power: 0.55 + Math.random() * 0.4 };
  d.resolved = false;
  d.settled = false;
  switchTo(gk);
  d.message = 'KEEPER VIEW — tap a zone of the goal to dive!';
  setTimeout(() => {
    if (G.state !== 'duel-keep' || d.resolved) return;
    const speed = 15 + d.cpuAim.power * 9;
    kickBall(-speed, clamp(d.cpuAim.y * 1.4, 1, 5.5), (d.cpuAim.z - ball.z) / Math.max(0.3, PITCH.spotDist / speed), 0);
    ball.lastTouch = taker;
    taker.kickT = 0.32;
    kickSound(0.7);
  }, 1400);
}

export function duelShoot(aimZ, aimY, power, curve) {
  const d = G.duel;
  if (!d || d.resolved || G.state !== 'duel') return;
  d.resolved = true;
  d.shots++;
  const taker = ball.owner;
  const speed = 14 + power * 12;
  const t = PITCH.spotDist / speed;
  kickBall(speed, clamp((aimY - BALL_R) / t + 0.5 * MATCH.gravity * t, 0.5, 8), (aimZ - ball.z) / t, curve * 1.8);
  ball.lastTouch = taker;
  if (taker) taker.kickT = 0.32;
  kickSound(0.5 + power * 0.5);
  // Rival keeper dives at a predicted point with skill error.
  const gk = G.players.find((p) => p.team === 'rival' && p.role === 'GK');
  const err = (Math.random() - 0.5) * 2 * (1.6 - G.difficulty.shotAcc);
  setTimeout(() => {
    if (G.state !== 'duel') return;
    gk.diveT = 0.55;
    gk.diveDir = Math.sign(aimZ + err) || 1;
    gk.vz = gk.diveDir * 7.2;
  }, G.difficulty.gkDelayMs);
}

export function duelDive(zoneZ, zoneY) {
  const d = G.duel;
  if (!d || G.state !== 'duel-keep' || d.resolved) return;
  const gk = G.players.find((p) => p.team === 'garuda' && p.role === 'GK');
  gk.diveT = 0.55;
  gk.diveDir = Math.sign(zoneZ) || 1;
  gk.vz = clamp(zoneZ * 2.2, -7.5, 7.5);
  gk.vx = 0.4;
  d.playerDive = { z: zoneZ, y: zoneY };
}

function duelResolve(scored, byPlayerShot) {
  const d = G.duel;
  if (byPlayerShot) {
    d.playerDots.push(scored);
    if (scored) { d.goals++; d.streak++; goalRoar(); exciteCrowd(1); d.message = 'GOAL! Buried in the corner!'; }
    else { d.streak = 0; d.message = 'Saved or wide — the keeper reads it!'; saveSound(); }
    setTimeout(() => {
      if (!G.duel) return;
      G.state = 'duel-keep';
      stageDuelKeep();
    }, 1600);
  } else {
    d.cpuDots.push(scored);
    d.cpuShots++;
    if (scored) { d.cpuGoals++; d.message = 'The rival scores. Shake it off.'; }
    else { d.saves++; d.message = 'SAVED! What a stop!'; saveSound(); exciteCrowd(0.6); }
    setTimeout(() => {
      if (!G.duel) return;
      d.round++;
      const decided = duelDecided();
      if (decided !== null) finishDuel(decided);
      else { G.state = 'duel'; stageDuelShot(); d.message = 'Drag to aim — release to strike. Curve the drag to bend it.'; }
    }, 1600);
  }
}

function duelDecided() {
  const d = G.duel;
  const pLeft = 5 - d.shots, cLeft = 5 - d.cpuShots;
  if (d.shots >= 5 && d.cpuShots >= 5) {
    if (d.goals !== d.cpuGoals) return d.goals > d.cpuGoals;
    return null; // sudden death continues
  }
  if (d.goals > d.cpuGoals + cLeft) return true;
  if (d.cpuGoals > d.goals + pLeft) return false;
  return null;
}

function finishDuel(playerWon) {
  const d = G.duel;
  showBanner(playerWon ? 'DUEL WON!' : 'DUEL LOST', `Garuda ${d.goals} — ${d.cpuGoals} Rival`, 3);
  say(playerWon ? 'Garuda wins the Penalty Duel!' : 'The rival takes the duel.');
  if (playerWon) { goalRoar(); exciteCrowd(1.2); if (G.onEvent) G.onEvent('confetti'); }
  G.state = 'fulltime';
  G.stateT = 0;
  if (d.fromCup) {
    setTimeout(() => advanceCup(playerWon), 2600);
  }
}

// ---- Goals, halves, full time ---------------------------------------------
function onGoal(scoringTeam) {
  ball.x = clamp(ball.x, -PITCH.length / 2 - 1.1, PITCH.length / 2 + 1.1);
  ball.vx = 0; ball.vz = 0; ball.vy = 0;
  G.score[scoringTeam]++;
  const scorer = ball.lastTouch && ball.lastTouch.team === scoringTeam ? ball.lastTouch : null;
  G.lastScorer = scorer;
  if (scorer) {
    rate(scorer, 0.8);
    scorer.mood = 'cel';
    scorer.celebStyle = G.celebStyle || 0;
  }
  const beatenGk = G.players.find((p) => p.team !== scoringTeam && p.role === 'GK');
  if (beatenGk) beatenGk.mood = 'sad';
  G.stats.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : 'Own goal', minute: Math.floor(G.clock / 60) + 1 });
  addMomentum(scoringTeam, 0.35);
  G.crowd = 1;
  exciteCrowd(1.3);
  goalRoar();
  whistle(1);
  showBanner('GOAL!', `${scorer ? scorer.name : 'Garuda'} scores — ${G.score.garuda} : ${G.score.rival}`, 2.6);
  say(`GOAL! ${scorer ? scorer.name : 'It is in'}! The crowd explodes!`);
  if (G.onEvent) G.onEvent('confetti');
  G.state = 'goal';
  G.stateT = 3.0; // room for the celebration (keys 1/2/3 switch style)
  G.replay.t = 0;
}

function endHalf() {
  whistle(2);
  if (G.half === 1) {
    G.half = 2;
    G.clock = 0;
    showBanner('HALF TIME', `Garuda ${G.score.garuda} : ${G.score.rival} Rival — second half next`, 3);
    say('Half time. Teams swap ends.');
    G.state = 'halftime';
    G.stateT = 3;
  } else {
    endMatch();
  }
}

function endMatch() {
  whistle(3);
  G.state = 'fulltime';
  G.stateT = 0;
  const won = G.score.garuda > G.score.rival;
  const drew = G.score.garuda === G.score.rival;
  showBanner('FULL TIME', `Garuda ${G.score.garuda} : ${G.score.rival} Rival`, 4);
  say(won ? 'Full time — Garuda wins!' : drew ? 'Full time — honours even.' : 'Full time — the rival takes it.');
  if (won) { exciteCrowd(1.2); if (G.onEvent) G.onEvent('confetti'); }
  if (G.mode === 'cup') {
    if (drew) setTimeout(() => startDuel(true), 3000);
    else setTimeout(() => advanceCup(won), 3000);
  }
}

// ---- Cup -------------------------------------------------------------------
const CUP_SAVE_KEY = 'gk-cup-save';
function saveCup() {
  try { localStorage.setItem(CUP_SAVE_KEY, JSON.stringify({ cupStage: G.cupStage, results: G.cup ? G.cup.results : [] })); } catch { /* storage unavailable */ }
}
function clearCupSave() {
  try { localStorage.removeItem(CUP_SAVE_KEY); } catch { /* storage unavailable */ }
}
export function hasCupSave() {
  try {
    const s = JSON.parse(localStorage.getItem(CUP_SAVE_KEY));
    return !!(s && Array.isArray(s.results) && s.cupStage >= 0 && s.cupStage <= 2);
  } catch { return false; }
}
export function loadCupSave() {
  try {
    const s = JSON.parse(localStorage.getItem(CUP_SAVE_KEY));
    if (!s || !Array.isArray(s.results) || s.cupStage < 0 || s.cupStage > 2) return false;
    G.cupStage = s.cupStage;
    G.cup = { results: s.results, champion: null };
    startMatch('cup');
    return true;
  } catch { return false; }
}

export function startCup() {
  G.mode = 'cup';
  G.cupStage = 0;
  G.cup = { results: [], champion: null };
  saveCup(); // fresh run overwrites any previous save
  startMatch('cup');
}

function advanceCup(won) {
  if (!G.cup) return;
  const opp = CUP_CLUBS[G.cupStage + 1];
  G.cup.results.push({ stage: G.cupStage, opp: opp ? opp.name : '—', won, score: `${G.score.garuda}-${G.score.rival}` });
  if (!won) {
    G.cup.champion = opp ? opp.name : 'Rival';
    showBanner('CUP RUN OVER', `${opp ? opp.name : 'Rival'} advances`, 3.5);
    G.state = 'fulltime';
    clearCupSave();
    return;
  }
  if (G.cupStage >= 2) {
    G.cup.champion = 'Garuda Nusantara';
    showBanner('NUSANTARA CUP CHAMPIONS!', 'Garuda lifts the trophy!', 5);
    goalRoar(); exciteCrowd(1.4);
    if (G.onEvent) G.onEvent('confetti');
    G.state = 'fulltime';
    clearCupSave();
    return;
  }
  G.cupStage++;
  saveCup();
  startMatch('cup');
}

export function startMatch(mode = 'quick') {
  G.mode = mode;
  G.score = { garuda: 0, rival: 0 };
  G.stats = freshStats();
  G.clock = 0;
  G.half = 1;
  G.momentum = 0;
  G.crowd = 0.3;
  G.difficulty = DIFFICULTY[mode === 'cup' ? G.cupStage : (G.diffIdx || 0)];
  G.lastCard = null; G.cardT = 0;
  for (const p of G.players) { p.stamina = 1; p.yellow = 0; p.sentOff = false; p.rating = 6.5; p.mood = null; }
  G.replay.frames = [];
  kickoff('garuda');
  const oppName = mode === 'cup' ? CUP_CLUBS[G.cupStage + 1].name : 'Rival';
  say(mode === 'cup' ? `${DIFFICULTY[G.cupStage].label}: Garuda vs ${oppName}!` : 'Quick match — Garuda vs Rival!');
  showBanner(mode === 'cup' ? DIFFICULTY[G.cupStage].label : 'KICK OFF', `Garuda vs ${oppName}`, 2);
}

// ---- Ball possession pickup / saves ----------------------------------------
function checkPickups() {
  if (ball.owner || G.state !== 'play') return;
  if (ball.y > 1.6) return;
  const sp = ballSpeed();
  for (const p of G.players) {
    if (p.sentOff || p.stunT > 0) continue;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    const reach = p.role === 'GK' ? 1.5 : 1.05;
    if (d > reach) continue;
    if (p.role === 'GK' && sp > 6) {
      // Save: parry the ball away from goal.
      const dir = attackDir(p.team);
      kickBall(dir * (4 + Math.random() * 3), 2.2, (Math.random() - 0.5) * 7, 0);
      ball.lastTouch = p;
      G.stats.saves[p.team]++;
      rate(p, 0.25);
      addMomentum(p.team, 0.1);
      saveSound();
      say(pick(SAVE_LINES)(p.name));
      exciteCrowd(0.5);
      return;
    }
    if (sp < 9 || (G.passTarget === p && sp < 16)) {
      ball.owner = p;
      ball.lastTouch = p;
      const wasPass = G.passTarget === p;
      G.passTarget = null;
      if (p.team === 'garuda') switchTo(p);
      if (wasPass) addMomentum(p.team, 0.015);
      return;
    }
  }
}

// ---- Replay -----------------------------------------------------------------
function recordFrame() {
  G.replay.frames.push({
    bx: ball.x, by: ball.y, bz: ball.z,
    players: G.players.map((p) => [p.x, p.z, p.dirX, p.dirZ]),
  });
  if (G.replay.frames.length > 50) G.replay.frames.shift();
}

function playReplay(dt) {
  const frames = G.replay.frames;
  if (!frames.length) return;
  G.replay.t += dt * 0.25 * 10; // 0.25x slow motion over the 5s buffer
  const idx = Math.min(frames.length - 1, Math.floor(G.replay.t));
  const f = frames[idx];
  ball.x = f.bx; ball.y = f.by; ball.z = f.bz;
  G.players.forEach((p, i) => {
    const s = f.players[i];
    if (s) { p.x = s[0]; p.z = s[1]; p.dirX = s[2]; p.dirZ = s[3]; p.speed = 3; }
  });
}

// ---- Main tick ---------------------------------------------------------------
export function tickMatch(dt) {
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.cardT > 0) G.cardT -= dt;
  setCrowdLevel(G.crowd);
  G.crowd = clamp(G.crowd - dt * 0.03, 0.15, 1);
  G.momentum *= Math.exp(-0.05 * dt);

  if (G.state === 'countdown') {
    G.stateT -= dt;
    if (G.stateT <= 0) { G.state = 'play'; whistle(1); say('Play on!'); }
  } else if (G.state === 'halftime') {
    G.stateT -= dt;
    if (G.stateT <= 0) kickoff('rival');
  } else if (G.state === 'goal') {
    G.stateT -= dt;
    // Celebration animation is driven by scorer.mood in the players sync.
    if (G.stateT <= 0) { G.state = 'replay'; G.stateT = 3.2; G.replay.t = 0; showBanner('REPLAY 0.25×', 'Watch the finish again', 3); }
  } else if (G.state === 'replay') {
    G.stateT -= dt;
    playReplay(dt);
    if (G.stateT <= 0) {
      const conceded = G.lastScorer && G.lastScorer.team === 'garuda' ? 'rival' : 'garuda';
      if (G.clock >= G.halfLen) endHalf();
      else kickoff(conceded);
    }
  } else if (G.state === 'play' || G.state === 'freekick') {
    G.clock += dt;
    if (ball.owner) G.stats.possession[ball.owner.team] += dt;
    if (G.clock >= G.halfLen && !ball.owner) { /* let the attack finish */ }
    if (G.clock >= G.halfLen + 4 || (G.clock >= G.halfLen && ball.owner && Math.abs(ball.x) < 20)) { endHalf(); return; }
    updateAI(G, dt, hooks);
    const ev = stepBall(dt);
    if (ev === 'goal-left') onGoal('rival');
    else if (ev === 'goal-right') onGoal('garuda');
    else if (ev === 'post') { say(pick(POST_LINES)); exciteCrowd(0.6); }
    else if (ev === 'bar') { say('Off the bar! The frame is still shaking!'); exciteCrowd(0.6); }
    else if (ev === 'out-side') {
      const team = ball.lastTouch && ball.lastTouch.team === 'garuda' ? 'rival' : 'garuda';
      restartThrowIn(team, ball.x, ball.z);
    } else if (ev === 'out-end-left' || ev === 'out-end-right') {
      const attacking = ev === 'out-end-right' ? 'garuda' : 'rival';
      const defending = attacking === 'garuda' ? 'rival' : 'garuda';
      if (ball.lastTouch && ball.lastTouch.team === defending) restartCorner(attacking, Math.sign(ball.z || 1));
      else restartGoalKick(defending);
    }
    checkPickups();
    recordFrame();
    if (G.state === 'freekick' && G.freekick && G.freekick.team === 'garuda' && ball.owner && ball.owner.team !== 'garuda') {
      G.state = 'play';
    }
  } else if (G.state === 'duel' || G.state === 'duel-keep') {
    const ev = stepBall(dt);
    const d = G.duel;
    // Keeper save check during a duel shot.
    if (!ball.owner && d && (ev === null)) {
      const gkTeam = G.state === 'duel' ? 'rival' : 'garuda';
      const gk = G.players.find((p) => p.team === gkTeam && p.role === 'GK');
      if (gk && Math.hypot(gk.x - ball.x, gk.z - ball.z) < 1.3 && ball.y < 2.6 && ballSpeed() > 4) {
        kickBall(-Math.sign(ball.vx) * 3, 2, (Math.random() - 0.5) * 6, 0);
        duelResolve(false, G.state === 'duel');
        d.resolved = true;
        d.settled = true;
      }
    }
    if (ev === 'goal-right' && G.state === 'duel' && d && !d.settled) { d.settled = true; duelResolve(true, true); }
    else if (ev === 'goal-left' && G.state === 'duel-keep' && d && !d.settled) { d.settled = true; duelResolve(true, false); }
    else if ((ev === 'out-end-right' || ev === 'out-side') && G.state === 'duel' && d && !d.settled) { d.settled = true; duelResolve(false, true); }
    else if ((ev === 'out-end-left' || ev === 'out-side') && G.state === 'duel-keep' && d && !d.settled) { d.settled = true; duelResolve(false, false); }
    else if (ev === 'post' || ev === 'bar') say('Off the woodwork!');
  }

  for (const p of G.players) integrate(p, dt);
  // Keep the controlled player's ring fresh after restarts.
  if (G.state === 'play' && ball.owner && ball.owner.team === 'garuda' && G.activeId !== ball.owner.id) {
    switchTo(ball.owner);
  }
}

export function clockText() {
  const total = Math.min(G.clock, G.halfLen);
  const matchSeconds = (G.half - 1) * 45 * 60 + (total / G.halfLen) * 45 * 60;
  const mm = Math.floor(matchSeconds / 60);
  const ss = Math.floor(matchSeconds % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function possessionPct() {
  const a = G.stats.possession.garuda, b = G.stats.possession.rival;
  const t = a + b;
  if (t < 0.5) return 50;
  return Math.round((a / t) * 100);
}
