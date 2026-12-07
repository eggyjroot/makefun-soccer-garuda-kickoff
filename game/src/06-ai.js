// GARUDA KICKOFF — 06-ai.js
// Role-based team AI: formation anchors that shift with the ball, support
// runs, nearest-man pressing, CPU dribbling/passing/shooting decisions,
// through-ball lane checks and goalkeeper positioning with delayed dives.
// The AI only sets movement targets and requests actions through hooks;
// 08-match.js executes them so rules stay in one place.

import { PITCH, MATCH, clamp, dist2 } from './01-config.js';
import { ball, ballSpeed } from './05-ball.js';

export function attackDir(team) { return team === 'garuda' ? 1 : -1; }
export function goalX(team) { return attackDir(team) * (PITCH.length / 2); }
export function ownGoalX(team) { return -attackDir(team) * (PITCH.length / 2); }

export function moveToward(p, tx, tz, maxSpeed, dt) {
  const dx = tx - p.x, dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15) {
    p.vx *= 0.7; p.vz *= 0.7;
    p.speed = Math.hypot(p.vx, p.vz);
    return;
  }
  const want = Math.min(maxSpeed, d * 2.2);
  const ax = (dx / d) * want, az = (dz / d) * want;
  const blend = Math.min(1, dt * 7);
  p.vx += (ax - p.vx) * blend;
  p.vz += (az - p.vz) * blend;
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.speed > 0.4) { p.dirX = p.vx / p.speed; p.dirZ = p.vz / p.speed; }
}

export function integrate(p, dt) {
  if (p.slideT > 0) { p.slideT -= dt; p.vx *= Math.exp(-3.2 * dt); p.vz *= Math.exp(-3.2 * dt); }
  if (p.stunT > 0) { p.stunT -= dt; p.vx *= 0.8; p.vz *= 0.8; }
  if (p.kickT > 0) p.kickT -= dt;
  if (p.diveT > 0) p.diveT -= dt;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.x = clamp(p.x, -PITCH.length / 2 - 1.5, PITCH.length / 2 + 1.5);
  p.z = clamp(p.z, -PITCH.width / 2 - 1.5, PITCH.width / 2 + 1.5);
  p.speed = Math.hypot(p.vx, p.vz);
  // Stamina: sprinting drains, jogging recovers.
  if (p.speed > MATCH.playerSpeed + 0.6) p.stamina = clamp(p.stamina - MATCH.staminaDrain * dt, 0, 1);
  else p.stamina = clamp(p.stamina + MATCH.staminaRegen * dt, 0, 1);
}

// Formation anchor shifted by the ball: the whole block slides toward play.
export function anchorTarget(p, G) {
  const dir = attackDir(p.team);
  const L = PITCH.length / 2, B = PITCH.width / 2;
  const ballShiftX = (ball.x / L) * 0.34;
  const ballShiftZ = (ball.z / B) * 0.22;
  let ax = (p.anchor.x * dir + ballShiftX * dir * 0.9) * L;
  let az = (p.anchor.z + ballShiftZ) * B;
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  if (teamHasBall && p.role !== 'GK') {
    // Support: push up and offer width when we have the ball.
    ax += dir * (p.role === 'FW' ? 6 : p.role === 'MF' ? 4 : 2);
    az += (p.anchor.z >= 0 ? 1 : -1) * (p.role === 'MF' ? 3.2 : 1.2);
  }
  if (!teamHasBall && p.role === 'FW') ax -= dir * 3; // striker drops to press line
  return { x: clamp(ax, -L + 1, L - 1), z: clamp(az, -B + 1, B - 1) };
}

// Goalkeeper: stands on the arc between ball and goal centre, comes out
// when the ball is close, and dives at shots after a reaction delay.
export function updateKeeper(p, G, dt, hooks) {
  const gx = ownGoalX(p.team);
  const dir = attackDir(p.team);
  const distToBall = Math.hypot(ball.x - gx, ball.z);
  const comeOut = clamp(6.5 - distToBall * 0.06, 1.2, 4.2);
  const tx = gx + dir * comeOut;
  const tz = clamp(ball.z * 0.55, -PITCH.goalWidth / 2 + 0.4, PITCH.goalWidth / 2 - 0.4);
  const incoming = !ball.owner && ballSpeed() > 7 && Math.sign(ball.vx) === Math.sign(gx - ball.x) && Math.abs(ball.x - gx) < 22;
  if (incoming && p.diveT <= 0) {
    if (p.decisionT <= 0) p.decisionT = G.difficulty.gkDelayMs / 1000;
    p.decisionT -= dt;
    if (p.decisionT <= 0) {
      // Predict where the ball crosses the goal line, with skill error.
      const tHit = Math.abs((gx - ball.x) / (ball.vx || 0.001));
      const predZ = ball.z + ball.vz * tHit + (Math.random() - 0.5) * 2 * G.difficulty.gkError;
      const side = Math.sign(predZ - p.z) || 1;
      p.diveT = 0.55;
      p.diveDir = side;
      p.vz = side * 7.5;
      p.vx = dir * 0.6;
      hooks.onKeeperDive(p);
      p.decisionT = 0.9;
    }
  } else {
    moveToward(p, tx, tz, 5.2, dt);
  }
  // Claim a slow loose ball near the box.
  if (!ball.owner && ballSpeed() < 3 && Math.hypot(ball.x - p.x, ball.z - p.z) < 1.1 && ball.y < 1.2) {
    hooks.onKeeperClaim(p);
  }
}

// Is the passing lane from (x,z) to (tx,tz) blocked by an opponent?
export function laneBlocked(x, z, tx, tz, opponents) {
  const dx = tx - x, dz = tz - z;
  const len2 = dx * dx + dz * dz || 1;
  for (const o of opponents) {
    const t = ((o.x - x) * dx + (o.z - z) * dz) / len2;
    if (t < 0.12 || t > 0.92) continue;
    const px = x + dx * t, pz = z + dz * t;
    if (dist2(o.x, o.z, px, pz) < 1.44) return true;
  }
  return false;
}

// CPU ball carrier: dribble, then pass / through / shoot by context.
function cpuCarrier(p, G, dt, hooks) {
  const dir = attackDir(p.team);
  const gx = goalX(p.team);
  const distGoal = Math.hypot(gx - p.x, p.z);
  const opponents = G.players.filter((q) => q.team !== p.team && !q.sentOff);
  const nearestOpp = opponents.reduce((best, o) => {
    const d = dist2(p.x, p.z, o.x, o.z);
    return d < best.d ? { o, d } : best;
  }, { o: null, d: Infinity });
  const pressured = nearestOpp.d < 16;
  p.decisionT -= dt;
  // Dribble toward goal, veering away from the nearest presser.
  let tx = gx, tz = clamp(p.z * 0.4, -8, 8);
  if (nearestOpp.o && nearestOpp.d < 25) {
    tz += (p.z >= nearestOpp.o.z ? 1 : -1) * 3.5;
  }
  const sprint = distGoal > 18 && !pressured;
  moveToward(p, tx, tz, MATCH.cpuSpeed * G.difficulty.speed * (sprint ? 1.25 : 1), dt);
  if (p.decisionT > 0) return;
  p.decisionT = 0.35 + Math.random() * 0.3;
  const mates = G.players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK' && !q.sentOff);
  if (distGoal < 19) {
    const aimZ = (Math.random() < G.difficulty.shotAcc ? (Math.random() < 0.5 ? -2.6 : 2.6) : (Math.random() - 0.5) * 7);
    hooks.onShoot(p, clamp(0.55 + (19 - distGoal) * 0.02, 0.5, 0.95), (Math.random() - 0.5) * 0.5, aimZ);
    return;
  }
  if (pressured || Math.random() < 0.4) {
    // Prefer a forward mate with an open lane; through ball if he is running.
    const options = mates
      .map((m) => ({ m, fwd: (m.x - p.x) * dir, blocked: laneBlocked(p.x, p.z, m.x, m.z, opponents) }))
      .sort((a, b) => (b.fwd - (b.blocked ? 30 : 0)) - (a.fwd - (a.blocked ? 30 : 0)));
    const pick = options[0];
    if (pick) {
      const through = pick.fwd > 6 && pick.m.speed > 3 && Math.random() < 0.45;
      hooks.onPass(p, pick.m, through);
      return;
    }
  }
}

// One AI tick for every non-controlled player.
export function updateAI(G, dt, hooks) {
  const carrier = ball.owner;
  for (const p of G.players) {
    if (p.sentOff) continue;
    if (p.id === G.activeId && G.state === 'play') continue; // human controlled
    if (p.slideT > 0 || p.stunT > 0) continue;
    if (p.role === 'GK') { updateKeeper(p, G, dt, hooks); continue; }
    const isCpu = p.team === 'rival';
    if (carrier === p) {
      if (isCpu) cpuCarrier(p, G, dt, hooks);
      else moveToward(p, goalX(p.team), p.z * 0.5, MATCH.cpuSpeed, dt);
      continue;
    }
    const myTeamHasBall = carrier && carrier.team === p.team;
    if (myTeamHasBall) {
      const t = anchorTarget(p, G);
      moveToward(p, t.x, t.z, MATCH.cpuSpeed * 0.92, dt);
      continue;
    }
    if (carrier) {
      // Defending: nearest presses the carrier, second nearest covers,
      // the rest hold the shifted shape.
      const mates = G.players.filter((q) => q.team === p.team && q.role !== 'GK' && !q.sentOff);
      const sorted = [...mates].sort((a, b) => dist2(a.x, a.z, carrier.x, carrier.z) - dist2(b.x, b.z, carrier.x, carrier.z));
      const rank = sorted.indexOf(p);
      const pressCount = G.difficulty.press > 0.7 ? 2 : 1;
      if (rank < pressCount) {
        const lead = 0.35;
        moveToward(p, carrier.x + carrier.vx * lead, carrier.z + carrier.vz * lead,
          MATCH.cpuSpeed * G.difficulty.speed * 1.08, dt);
        const d = Math.hypot(p.x - carrier.x, p.z - carrier.z);
        p.decisionT -= dt;
        if (d < MATCH.tackleRange + 0.4 && p.decisionT <= 0) {
          p.decisionT = 0.7;
          if (Math.random() < (isCpu ? G.difficulty.press : 0.5)) hooks.onTackle(p);
        }
      } else if (rank === pressCount) {
        // Cover: goal-side of the carrier.
        const gx = ownGoalX(p.team);
        moveToward(p, (carrier.x + gx) / 2, carrier.z * 0.7, MATCH.cpuSpeed, dt);
      } else {
        const t = anchorTarget(p, G);
        moveToward(p, t.x, t.z, MATCH.cpuSpeed * 0.9, dt);
      }
      continue;
    }
    // Loose ball: nearest two chase, others take shape.
    const mates = G.players.filter((q) => q.team === p.team && q.role !== 'GK' && !q.sentOff);
    const sorted = [...mates].sort((a, b) => dist2(a.x, a.z, ball.x, ball.z) - dist2(b.x, b.z, ball.x, ball.z));
    if (sorted.indexOf(p) < 2) {
      moveToward(p, ball.x + ball.vx * 0.25, ball.z + ball.vz * 0.25, MATCH.cpuSpeed * 1.05, dt);
    } else {
      const t = anchorTarget(p, G);
      moveToward(p, t.x, t.z, MATCH.cpuSpeed * 0.9, dt);
    }
  }
}
