// GARUDA KICKOFF — 09-hud.js
// Broadcast HUD: score bug with match clock, Momentum Wave bar, crowd
// meter, active-player stamina, shot power gauge with curve indicator,
// minimap radar, live match statistics (with count-up animation), one-line
// commentary, cinematic banners, the Penalty Duel stat panel, the cup
// bracket and full-time stats with player ratings. DOM ids in index.html.

import { PITCH, CUP_CLUBS, DIFFICULTY, clamp } from './01-config.js';
import { ball } from './05-ball.js';
import { G, clockText, possessionPct, activePlayer, hasCupSave } from './08-match.js';

const el = {};
let diffBtns = [];
export function bindHud() {
  for (const id of [
    'scoreboard', 'sb-home', 'sb-away', 'sb-clock', 'sb-half', 'momentum-fill', 'momentum-label',
    'crowd-fill', 'stamina-fill', 'stamina-name', 'power-wrap', 'power-fill', 'curve-label',
    'commentary', 'banner', 'banner-main', 'banner-sub', 'radar', 'stats-panel', 'stats-body',
    'duel-panel', 'duel-goals', 'duel-shots', 'duel-saves', 'duel-streak', 'duel-dots', 'duel-msg',
    'cup-panel', 'cup-body', 'fulltime-panel', 'fulltime-body', 'menu', 'mode-label', 'menu-continue',
  ]) el[id] = document.getElementById(id);
  diffBtns = [...document.querySelectorAll('[data-diff]')];
}

// Count-up display state: shown numbers lerp toward the real stats.
const disp = { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], saves: [0, 0], xg: [0, 0], poss: 50 };
let dispStats = null;
function lerpDisp() {
  const s = G.stats;
  if (!s) return;
  if (dispStats !== s) { // new match: restart the count-up from zero
    dispStats = s;
    for (const k of ['shots', 'onTarget', 'passes', 'tackles', 'saves', 'xg']) disp[k] = [0, 0];
    disp.poss = 50;
  }
  const step = (cur, target) => (G.shotMode || Math.abs(target - cur) < 0.02 ? target : cur + (target - cur) * 0.16);
  for (const k of ['shots', 'onTarget', 'passes', 'tackles', 'saves', 'xg']) {
    disp[k][0] = step(disp[k][0], s[k].garuda);
    disp[k][1] = step(disp[k][1], s[k].rival);
  }
  disp.poss = step(disp.poss, possessionPct());
}

function statsRows() {
  const s = G.stats;
  if (!s) return '';
  const poss = Math.round(disp.poss);
  const rows = [
    ['xG', disp.xg[0].toFixed(2), disp.xg[1].toFixed(2)],
    ['Shots', Math.round(disp.shots[0]), Math.round(disp.shots[1])],
    ['On target', Math.round(disp.onTarget[0]), Math.round(disp.onTarget[1])],
    ['Possession', `${poss}%`, `${100 - poss}%`],
    ['Passes', Math.round(disp.passes[0]), Math.round(disp.passes[1])],
    ['Tackles', Math.round(disp.tackles[0]), Math.round(disp.tackles[1])],
    ['Saves', Math.round(disp.saves[0]), Math.round(disp.saves[1])],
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
  g.fillStyle = 'rgba(8,26,16,0.94)';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 1;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.beginPath(); g.moveTo(W / 2, 4); g.lineTo(W / 2, H - 4); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 12, 0, 7); g.stroke();
  const X = (x) => ((x + PITCH.length / 2) / PITCH.length) * (W - 8) + 4;
  const Z = (z) => ((z + PITCH.width / 2) / PITCH.width) * (H - 8) + 4;
  for (const p of G.players) {
    if (p.sentOff) continue;
    g.fillStyle = p.team === 'garuda' ? '#e63946' : '#4d7dd1';
    g.beginPath();
    g.arc(X(p.x), Z(p.z), p.id === G.activeId ? 4 : 2.6, 0, 7);
    g.fill();
    if (p.id === G.activeId) {
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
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

function ratingsHtml() {
  const top = [...G.players]
    .filter((p) => typeof p.rating === 'number')
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);
  if (!top.length) return '';
  const rows = top.map((p) =>
    `<div class="ft-rating"><span class="r-name">${p.name}<span class="r-team ${p.team === 'garuda' ? 'r-gar' : 'r-riv'}">${p.team === 'garuda' ? 'GAR' : 'RIV'}</span></span><span class="r-val">${p.rating.toFixed(1)}</span></div>`).join('');
  return `<div class="ft-ratings-title">TOP PLAYER RATINGS</div>${rows}`;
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
    ratingsHtml() +
    `<div class="ft-note">xG ${s.xg.garuda.toFixed(2)}-${s.xg.rival.toFixed(2)} · Possession ${poss}% · Shots ${s.shots.garuda}-${s.shots.rival}</div>`;
}

export function updateHud() {
  if (!el['scoreboard']) return;
  lerpDisp();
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
  fill.style.background = Math.abs(m) >= 0.99 ? '#f5d13d' : m >= 0 ? '#e63946' : '#4d7dd1';
  el['momentum-label'].textContent = Math.abs(m) >= 0.99
    ? (m > 0 ? 'GOLDEN SHOT READY!' : 'RIVAL MOMENTUM — DANGER!')
    : 'MOMENTUM WAVE';
  el['crowd-fill'].style.width = `${Math.round(G.crowd * 100)}%`;
  const p = activePlayer();
  if (p) {
    el['stamina-name'].textContent = `${p.name} · ${p.role}`;
    el['stamina-fill'].style.width = `${Math.round(p.stamina * 100)}%`;
    el['stamina-fill'].style.background = p.stamina > 0.4 ? '#37d67a' : p.stamina > 0.18 ? '#f5d13d' : '#e63946';
  }
  // Power gauge while charging (match or duel).
  const charging = G.charge.active || (G.duel && G.duel.charging);
  const power = G.charge.active ? G.charge.power : (G.duel ? G.duel.power : 0);
  el['power-wrap'].classList.toggle('live', charging || power > 0.02);
  el['power-fill'].style.width = `${Math.round(clamp(power, 0, 1) * 100)}%`;
  const curve = G.charge.curve || 0;
  el['curve-label'].textContent = charging
    ? (curve < -0.25 ? 'CURVE ◀◀' : curve > 0.25 ? 'CURVE ▶▶' : 'CURVE ·')
    : '';
  el['commentary'].textContent = G.commentary;
  // Cinematic banner (class-driven fade/slide).
  el['banner'].classList.toggle('show', G.bannerT > 0);
  if (G.bannerT > 0) {
    el['banner-main'].textContent = G.banner;
    el['banner-sub'].textContent = G.bannerSub;
  }
  drawRadar();
  el['stats-panel'].classList.toggle('show', !(G.state === 'duel' || G.state === 'duel-keep' || G.state === 'fulltime' || G.shotMode === 'cup'));
  el['stats-body'].innerHTML = statsRows();
  // Duel panel.
  const duelOn = G.state === 'duel' || G.state === 'duel-keep' || (G.mode === 'duel' && G.state === 'fulltime');
  el['duel-panel'].classList.toggle('show', duelOn && !!G.duel);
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
  el['cup-panel'].classList.toggle('show', showCup);
  if (showCup) el['cup-body'].innerHTML = cupHtml();
  const showFt = G.state === 'fulltime' || G.shotMode === 'cup';
  el['fulltime-panel'].classList.toggle('show', showFt && !!G.stats);
  if (showFt && G.stats) el['fulltime-body'].innerHTML = fulltimeHtml();
  el['menu'].style.display = G.state === 'menu' ? 'flex' : 'none';
  // Menu extras: difficulty highlight + Continue Cup visibility.
  for (const b of diffBtns) b.classList.toggle('sel', Number(b.dataset.diff) === (G.diffIdx || 0));
  if (el['menu-continue']) el['menu-continue'].style.display = hasCupSave() ? 'block' : 'none';
}
