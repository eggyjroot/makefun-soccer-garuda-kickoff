// GARUDA KICKOFF — 09-hud.js
// Broadcast HUD: scoreboard with match clock, Momentum Wave bar, crowd
// meter, active-player stamina, shot power gauge with curve indicator,
// minimap radar, live match statistics, one-line commentary, centre
// banners, the Penalty Duel stat panel, the cup bracket and full-time
// stats. All DOM ids are declared in index.html.

import { PITCH, CUP_CLUBS, DIFFICULTY, clamp } from './01-config.js';
import { ball } from './05-ball.js';
import { G, clockText, possessionPct, activePlayer } from './08-match.js';

const el = {};
export function bindHud() {
  for (const id of [
    'scoreboard', 'sb-home', 'sb-away', 'sb-clock', 'sb-half', 'momentum-fill', 'momentum-label',
    'crowd-fill', 'stamina-fill', 'stamina-name', 'power-wrap', 'power-fill', 'curve-label',
    'commentary', 'banner', 'banner-main', 'banner-sub', 'radar', 'stats-panel', 'stats-body',
    'duel-panel', 'duel-goals', 'duel-shots', 'duel-saves', 'duel-streak', 'duel-dots', 'duel-msg',
    'cup-panel', 'cup-body', 'fulltime-panel', 'fulltime-body', 'menu', 'mode-label',
  ]) el[id] = document.getElementById(id);
}

function statsRows() {
  const s = G.stats;
  if (!s) return '';
  const poss = possessionPct();
  const rows = [
    ['Shots', s.shots.garuda, s.shots.rival],
    ['On target', s.onTarget.garuda, s.onTarget.rival],
    ['Possession', `${poss}%`, `${100 - poss}%`],
    ['Passes', s.passes.garuda, s.passes.rival],
    ['Tackles', s.tackles.garuda, s.tackles.rival],
    ['Saves', s.saves.garuda, s.saves.rival],
  ];
  return rows.map(([k, a, b]) =>
    `<div class="stat-row"><span class="stat-a">${a}</span><span class="stat-k">${k}</span><span class="stat-b">${b}</span></div>`).join('');
}

function drawRadar() {
  const c = el['radar'];
  if (!c) return;
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(10,40,22,0.92)';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.lineWidth = 1;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.beginPath(); g.moveTo(W / 2, 4); g.lineTo(W / 2, H - 4); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 12, 0, 7); g.stroke();
  const X = (x) => ((x + PITCH.length / 2) / PITCH.length) * (W - 8) + 4;
  const Z = (z) => ((z + PITCH.width / 2) / PITCH.width) * (H - 8) + 4;
  for (const p of G.players) {
    if (p.sentOff) continue;
    g.fillStyle = p.team === 'garuda' ? '#ffc93e' : '#ff5a6e';
    g.beginPath();
    g.arc(X(p.x), Z(p.z), p.id === G.activeId ? 4 : 2.6, 0, 7);
    g.fill();
    if (p.id === G.activeId) {
      g.strokeStyle = '#f2b83b'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(X(p.x), Z(p.z), 5.5, 0, 7); g.stroke();
    }
  }
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(X(ball.x), Z(ball.z), 3, 0, 7); g.fill();
  g.strokeStyle = '#10151c'; g.stroke();
}

function cupHtml() {
  const stageNames = ['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
  const results = G.cup ? G.cup.results : [];
  let html = '<div class="cup-title">🏆 NUSANTARA CUP</div>';
  for (let s = 0; s < 3; s++) {
    const opp = CUP_CLUBS[s + 1];
    const r = results[s];
    const current = G.mode === 'cup' && G.cupStage === s && !r;
    const status = r ? (r.won ? `WON ${r.score}` : `LOST ${r.score}`) : current ? 'PLAYING NOW' : 'UPCOMING';
    html += `<div class="cup-row${current ? ' cup-current' : ''}"><span class="cup-stage">${stageNames[s]}</span>` +
      `<span class="cup-match">Garuda vs ${opp.name}</span><span class="cup-status">${status}</span></div>`;
  }
  if (G.cup && G.cup.champion) html += `<div class="cup-champ">Champion: ${G.cup.champion}</div>`;
  html += `<div class="cup-note">8 clubs entered · ${DIFFICULTY[G.cupStage].label} difficulty rises each round</div>`;
  return html;
}

function fulltimeHtml() {
  const s = G.stats;
  const poss = possessionPct();
  const scorers = s.scorers.length
    ? s.scorers.map((x) => `${x.name} ${x.minute}'`).join(' · ')
    : 'No goals';
  return `<div class="ft-score">GARUDA ${G.score.garuda} — ${G.score.rival} RIVAL</div>` +
    `<div class="ft-scorers">Scorers: ${scorers}</div>` +
    statsRows() +
    `<div class="ft-note">Possession ${poss}% · Shots ${s.shots.garuda}-${s.shots.rival} · Saves ${s.saves.garuda}-${s.saves.rival}</div>`;
}

export function updateHud() {
  if (!el['scoreboard']) return;
  el['sb-home'].textContent = `GAR ${G.score.garuda}`;
  el['sb-away'].textContent = `${G.score.rival} RIV`;
  el['sb-clock'].textContent = clockText();
  el['sb-half'].textContent = G.half === 1 ? '1ST' : '2ND';
  el['mode-label'].textContent = G.mode === 'cup' ? `NUSANTARA CUP · ${DIFFICULTY[G.cupStage].label}` : G.mode === 'duel' ? 'PENALTY DUEL' : 'QUICK MATCH';
  // Momentum bar: centre-zero, gold when full.
  const m = G.momentum;
  const fill = el['momentum-fill'];
  fill.style.left = m >= 0 ? '50%' : `${50 + m * 50}%`;
  fill.style.width = `${Math.abs(m) * 50}%`;
  fill.style.background = Math.abs(m) >= 0.99 ? '#ffc93e' : m >= 0 ? '#35d3e6' : '#ff5a6e';
  el['momentum-label'].textContent = Math.abs(m) >= 0.99
    ? (m > 0 ? 'GOLDEN SHOT READY!' : 'RIVAL MOMENTUM — DANGER!')
    : 'MOMENTUM WAVE';
  el['crowd-fill'].style.width = `${Math.round(G.crowd * 100)}%`;
  const p = activePlayer();
  if (p) {
    el['stamina-name'].textContent = `${p.name} · ${p.role}`;
    el['stamina-fill'].style.width = `${Math.round(p.stamina * 100)}%`;
    el['stamina-fill'].style.background = p.stamina > 0.4 ? '#37d67a' : p.stamina > 0.18 ? '#f2b83b' : '#e5484d';
  }
  // Power gauge while charging (match or duel).
  const charging = G.charge.active || (G.duel && G.duel.charging);
  const power = G.charge.active ? G.charge.power : (G.duel ? G.duel.power : 0);
  el['power-wrap'].style.opacity = charging || power > 0.02 ? '1' : '0';
  el['power-fill'].style.width = `${Math.round(clamp(power, 0, 1) * 100)}%`;
  const curve = G.charge.curve || 0;
  el['curve-label'].textContent = charging
    ? (curve < -0.25 ? 'CURVE ◀◀' : curve > 0.25 ? 'CURVE ▶▶' : 'CURVE ·')
    : '';
  el['commentary'].textContent = G.commentary;
  // Centre banner.
  if (G.bannerT > 0) {
    el['banner'].style.opacity = '1';
    el['banner-main'].textContent = G.banner;
    el['banner-sub'].textContent = G.bannerSub;
  } else {
    el['banner'].style.opacity = '0';
  }
  drawRadar();
  el['stats-panel'].style.display = (G.state === 'duel' || G.state === 'duel-keep' || G.state === 'fulltime' || G.shotMode === 'cup') ? 'none' : 'block';
  el['stats-body'].innerHTML = statsRows();
  // Duel panel.
  const duelOn = G.state === 'duel' || G.state === 'duel-keep' || (G.mode === 'duel' && G.state === 'fulltime');
  el['duel-panel'].style.display = duelOn && G.duel ? 'block' : 'none';
  if (duelOn && G.duel) {
    const d = G.duel;
    el['duel-goals'].textContent = d.goals;
    el['duel-shots'].textContent = d.shots;
    el['duel-saves'].textContent = d.saves;
    el['duel-streak'].textContent = d.streak;
    const dots = (arr) => arr.map((x) => (x ? '●' : '○')).join(' ');
    el['duel-dots'].textContent = `GAR ${dots(d.playerDots)}   RIV ${dots(d.cpuDots)}`;
    el['duel-msg'].textContent = d.message;
  }
  // Cup + full-time panels.
  const showCup = G.mode === 'cup' || G.shotMode === 'cup';
  el['cup-panel'].style.display = showCup ? 'block' : 'none';
  if (showCup) el['cup-body'].innerHTML = cupHtml();
  const showFt = G.state === 'fulltime' || G.shotMode === 'cup';
  el['fulltime-panel'].style.display = showFt && G.stats ? 'block' : 'none';
  if (showFt && G.stats) el['fulltime-body'].innerHTML = fulltimeHtml();
  el['menu'].style.display = G.state === 'menu' ? 'flex' : 'none';
}
