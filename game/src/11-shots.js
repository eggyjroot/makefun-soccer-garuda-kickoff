
import { PITCH, MATCH, makeRng } from './01-config.js';
import { ball, placeBall, showTrajectory } from './05-ball.js';
import { resetPositions } from './04-players.js';
import { G, startMatch, startDuel, switchTo, say, showBanner } from './08-match.js';
import { shotVector } from './07-input.js';
import { exciteCrowd, burstGrass, updateGrass, rippleNet } from './03-world.js';

function byRole(team, role, nth = 0) {
  return G.players.filter((p) => p.team === team && p.role === role)[nth];
}

function freeze() {
  G.stateT = 9999;
  for (const p of G.players) { p.vx = 0; p.vz = 0; }
}

export function stageShot(name, seed = 1) {
  const rng = makeRng(seed * 7919 + 13); G.shotMode = name;
  if (name === 'kickoff') {
    startMatch('quick'); G.state = 'play'; resetPositions(G.players, 'garuda'); placeBall(0, 2.4); const fw = byRole('garuda', 'FW'); fw.focusT = 1;
    for (const p of G.players) { p.x *= 0.52; p.z *= 0.62; }
    fw.x = -0.37; fw.z = 2.4; fw.dirX = 1; fw.dirZ = 0; const cmf = byRole('garuda', 'MF', 1); cmf.x = -2.4; cmf.z = 1.6;
    const gdf0 = byRole('garuda', 'DF', 0); gdf0.x = -4.6; gdf0.z = -2.8; const gdf1 = byRole('garuda', 'DF', 1); gdf1.x = -4.3; gdf1.z = 2.6;
    const rdf0 = byRole('rival', 'DF', 0); rdf0.x = 4.4; rdf0.z = -3; const rdf1 = byRole('rival', 'DF', 1); rdf1.x = 4.8; rdf1.z = .2; const rdf2 = byRole('rival', 'DF', 2); rdf2.x = 4.2; rdf2.z = 2.8;
    const kmf = byRole('garuda', 'MF', 2); kmf.x = -3.4; kmf.z = 3.4; document.getElementById('stats-panel').style.display = 'none';
    const rgk = byRole('rival', 'GK'); rgk.x = 5.6; rgk.z = -.6; rgk.focusT = 1; rgk.dirX = -1; rgk.dirZ = 0;
    const ggk = byRole('garuda', 'GK'); ggk.x = -5.6; ggk.z = .6; ggk.focusT = 1; ggk.dirX = 1; ggk.dirZ = 0;
    const rfw = byRole('rival', 'FW'); rfw.x = 2.6; rfw.z = -1.8;
    for (const p of G.players) { p.x = Math.max(-5.6, Math.min(5.6, p.x)); p.z = Math.max(-4.6, Math.min(4.6, p.z)); }
    ball.owner = fw; ball.lastTouch = fw; switchTo(fw);
    byRole('rival', 'FW').model.stamina.visible = false;
    G.score = { garuda: 0, rival: 0 };
    G.clock = 0; G.half = 1; G.momentum = 0.18; G.crowd = 0.45; say('Kick-off at Nusantara Stadium — Garuda vs Rival!');
    showBanner('KICK OFF', 'Garuda vs Rival · Nusantara Stadium', 9999); G.cameraMode = 'kickoff'; freeze();
  } else if (name === 'attack') {
    startMatch('quick'); G.state = 'play'; resetPositions(G.players, 'garuda'); const fw = byRole('garuda', 'FW');
    fw.x = 19.5; fw.z = -3.2; fw.dirX = 1; fw.dirZ = 0.18; fw.stamina = 0.58; fw.speed = 7.6; fw.kickT = 0.18; fw.focusT = 1; fw.headYaw = -0.3;
    placeBall(20.4, -3.0); ball.owner = fw; ball.lastTouch = fw; switchTo(fw);
    const mf = byRole('garuda', 'MF', 1); mf.x = 15; mf.z = -11; mf.dirX = 1; mf.dirZ = 0;
    const mf2 = byRole('garuda', 'MF', 0); mf2.x = 13; mf2.z = -5.5; mf2.dirX = 1; mf2.dirZ = 0.2;
    const df = byRole('rival', 'DF', 1); df.x = 22.5; df.z = -1.2; df.slideT = 0.42; df.dirX = -1; df.dirZ = 0.3; df.mood = 'grit';
    burstGrass(df.x, df.z, 1.4); burstGrass(fw.x, fw.z, 0.9);
    for (let i = 0; i < 7; i++) updateGrass(0.05);
    const df2 = byRole('rival', 'DF', 0); df2.x = 25.5; df2.z = 4.5; df2.dirX = -1; df2.dirZ = 0;
    const df3 = byRole('rival', 'DF', 2); df3.x = 26.5; df3.z = -6; df3.dirX = -1; df3.dirZ = 0; const gk = byRole('rival', 'GK');
    gk.x = PITCH.length / 2 - 1.4; gk.z = 0.9; gk.diveT = 0.34; gk.diveDir = 1; gk.dirX = -1; gk.dirZ = 0; gk.mood = 'focus';
    const rmf = byRole('rival', 'MF', 0); rmf.x = 12; rmf.z = 2; rmf.dirX = -1; rmf.dirZ = 0;
    const mf3 = byRole('garuda', 'MF', 2); mf3.x = 9; mf3.z = -11; mf3.dirX = 1; mf3.dirZ = 0.1;
    G.charge.active = true; G.charge.power = 0.75; G.charge.curve = 0.8; const shotSpeed = 23; const shotT = (PITCH.length / 2 - ball.x) / shotSpeed;
    showTrajectory(shotSpeed, (2.0 - 0.4) / shotT + 0.5 * MATCH.gravity * shotT, (2.6 - ball.z) / shotT, 0.9);
    G.score = { garuda: 1, rival: 0 };
    G.half = 2; G.clock = G.halfLen * 0.42; G.momentum = 1; G.crowd = 0.85; G.stats.shots.garuda = 6; G.stats.onTarget.garuda = 4;
    G.stats.shots.rival = 3; G.stats.onTarget.rival = 2; G.stats.passes.garuda = 41; G.stats.passes.rival = 33;
    G.stats.tackles.garuda = 5; G.stats.tackles.rival = 4; G.stats.saves.garuda = 2; G.stats.saves.rival = 3;
    G.stats.possession.garuda = 38; G.stats.possession.rival = 27;
    if (G.stats.xg) { G.stats.xg.garuda = 1.84; G.stats.xg.rival = 0.92; }
    say('Momentum Wave full — Gilang shapes a golden curler!'); G.bannerT = 0; G.cameraMode = 'attack'; freeze(); G.charge.active = true;
  } else if (name === 'penalty') {
    startMatch('quick'); startDuel(false); const d = G.duel; d.goals = 2; d.shots = 3; d.saves = 1; d.streak = 2;
    d.playerDots = [true, true, false]; d.cpuDots = [true, false]; d.cpuGoals = 1; d.cpuShots = 2; d.power = 0.68; d.charging = true;
    G.charge.curve = 0.7; d.aimX = 2.6; d.aimY = 1.9; d.message = 'Drag to aim — release to strike. Curve the drag to bend it.'; const taker = byRole('garuda', 'FW');
    taker.x = PITCH.length / 2 - PITCH.spotDist - 2.2; taker.z = 3; taker.dirX = 0.94; taker.dirZ = 0.34; taker.focusT = 1; taker.headYaw = -0.85;
    placeBall(PITCH.length / 2 - PITCH.spotDist, 0); ball.owner = taker; ball.lastTouch = taker; switchTo(taker); const gk = byRole('rival', 'GK');
    gk.x = PITCH.length / 2 - 0.4; gk.z = -0.6; gk.dirX = -1; gk.dirZ = 0; gk.focusT = 1; gk.headYaw = 0.4;
    const speed = 14 + 0.68 * 12; const t = PITCH.spotDist / speed; showTrajectory(speed, (1.9 - 0.32) / t + 0.5 * MATCH.gravity * t, (2.6 - 0) / t, 0.9);
    G.score = { garuda: 2, rival: 1 };
    G.half = 2; G.clock = G.halfLen * 0.82; G.bannerT = 0;
    G.momentum = 0.4; G.crowd = 0.8; say('Penalty Duel — pick your corner, bend it home!'); G.cameraMode = 'penalty'; freeze();
  } else if (name === 'cup') {
    G.cupStage = 1;
    G.cup = { results: [{ stage: 0, opp: 'Kala Krakatau', won: true, score: '2-1' }, { stage: 1, opp: 'Borneo Hornbills', won: true, score: '2-1' }], champion: null };
    startMatch('cup'); G.cupStage = 1;
    G.cup = { results: [{ stage: 0, opp: 'Kala Krakatau', won: true, score: '2-1' }, { stage: 1, opp: 'Borneo Hornbills', won: true, score: '2-1' }], champion: null };
    resetPositions(G.players, 'garuda'); const fw = byRole('garuda', 'FW');
    rippleNet(1, 1.8, 1.1, 1e9); fw.x = 27.5; fw.z = 2.5; fw.dirX = 0.4; fw.dirZ = 0.9; fw.speed = 2; fw.mood = 'cel'; fw.celebStyle = 1; fw.lookLock = 1; placeBall(PITCH.length / 2 + 0.9, 1.8); ball.y = 1.1;
    ball.lastTouch = fw; const gk = byRole('rival', 'GK'); gk.x = PITCH.length / 2 - 1.2; gk.z = -1.6; gk.diveT = 0.3; gk.diveDir = -1; gk.dirX = -1; gk.dirZ = 0;
    gk.mood = 'sad'; burstGrass(fw.x, fw.z, 0.7);
    for (let i = 0; i < 5; i++) updateGrass(0.05);
    const mf = byRole('garuda', 'MF', 1); mf.x = 26.5; mf.z = 10.5; mf.dirX = -0.4; mf.dirZ = 0.85; mf.mood = 'cel'; mf.celebStyle = 2; mf.lookLock = 1;
    const mf2 = byRole('garuda', 'MF', 2); mf2.x = 22.5; mf2.z = -3.5; mf2.dirX = 0.5; mf2.dirZ = 0.7; mf2.mood = 'cel'; mf2.celebStyle = 0; mf2.lookLock = 1;
    switchTo(fw);
    G.score = { garuda: 2, rival: 1 };
    G.half = 2; G.clock = G.halfLen; G.momentum = 0.65; G.crowd = 1; exciteCrowd(1.3);
    G.stats.shots.garuda = 9; G.stats.onTarget.garuda = 6; G.stats.shots.rival = 6; G.stats.onTarget.rival = 3;
    G.stats.passes.garuda = 74; G.stats.passes.rival = 61; G.stats.tackles.garuda = 8; G.stats.tackles.rival = 7;
    G.stats.saves.garuda = 3; G.stats.saves.rival = 4; G.stats.possession.garuda = 58; G.stats.possession.rival = 47;
    G.stats.xg.garuda = 1.92; G.stats.xg.rival = 1.04; fw.rating = 8.4; mf.rating = 7.4; mf2.rating = 7.1;
    byRole('garuda', 'GK').rating = 7.3; byRole('garuda', 'DF', 0).rating = 7.0; byRole('garuda', 'DF', 1).rating = 6.8; byRole('rival', 'FW').rating = 7.2;
    gk.rating = 6.6;
    G.stats.scorers = [
      { team: 'garuda', name: 'Gilang', minute: 23 },
      { team: 'rival', name: 'Yoga', minute: 51 },
      { team: 'garuda', name: 'Gilang', minute: 78 },
    ]; G.state = 'replay'; showBanner('REPLAY 0.25×', 'Gilang bends the winner into the corner!', 9999);
    say('Full time in the semi-final — Garuda marches on!'); G.cameraMode = 'cup'; G.confettiSeeded = rng; freeze();
  } else if (name === 'faces') {
    startMatch('quick'); G.state = 'play'; resetPositions(G.players, 'garuda');
    const cast = [['garuda', 0, 'focus'], ['garuda', 1, 'neutral'], ['garuda', 2, 'grit'], ['garuda', 3, 'cel'],
      ['garuda', 4, 'focus'], ['garuda', 5, 'sad'], ['garuda', 6, 'cel'], ['rival', 6, 'grit']]; const shown = new Set();
    cast.forEach(([team, idx, mood], i) => {
      const p = G.players.find((q) => q.team === team && q.index === idx); shown.add(p.id);
      p.x = -3.08 + i * 0.88; p.z = 0; p.dirX = 0; p.dirZ = 1; p.speed = 0; p.lookLock = 1; p.mood = mood === 'neutral' ? null : mood;
      if (mood === 'cel') p.celebStyle = 1;
      p.model.group.visible = true;
    });
    for (const p of G.players) {
      if (!shown.has(p.id)) { p.x = 40; p.z = -30; }
      p.model.tag.visible = p.model.stamina.visible = p.model.ring.visible = p.model.disc.visible = false;
    }
    placeBall(0, -7);
    if (ball.mesh) ball.mesh.visible = ball.shadow.visible = false;
    G.cameraMode = 'faces'; G.bannerT = 0; freeze();
  }
  return name;
}
