// GARUDA KICKOFF — 02-audio.js
// Fully synthesized WebAudio sound: referee whistle, ball kicks, tackle thuds,
// crowd swell and the goal roar. No audio files are loaded; every sound is
// generated from oscillators and filtered noise at runtime.

let ctx = null;
let master = null;
let crowdGain = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startCrowdBed();
  } catch (e) { ctx = null; }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

function noiseBuffer(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// Looping filtered-noise crowd bed; its gain follows the crowd meter.
function startCrowdBed() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.value = 700; filt.Q.value = 0.6;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.05;
  src.connect(filt); filt.connect(crowdGain); crowdGain.connect(master);
  src.start();
}

export function setCrowdLevel(level) {
  if (!ctx || !crowdGain) return;
  crowdGain.gain.setTargetAtTime(0.04 + level * 0.22, ctx.currentTime, 0.25);
}

export function whistle(times = 1) {
  if (!ctx || muted) return;
  for (let i = 0; i < times; i++) {
    const t0 = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    osc.type = 'square'; osc.frequency.value = 2350;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
    g.gain.setValueAtTime(0.12, t0 + 0.16);
    g.gain.linearRampToValueAtTime(0, t0 + 0.2);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + 0.22);
  }
}

export function kickSound(power = 0.5) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160 + power * 80, t0);
  osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.25 + power * 0.3, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + 0.18);
}

export function thudSound() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.15);
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = 300;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.3, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
  src.connect(filt); filt.connect(g); g.connect(master);
  src.start(t0);
}

export function goalRoar() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2.2);
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.Q.value = 0.8;
  filt.frequency.setValueAtTime(500, t0);
  filt.frequency.linearRampToValueAtTime(1100, t0 + 0.4);
  filt.frequency.linearRampToValueAtTime(600, t0 + 2.0);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.01, t0);
  g.gain.exponentialRampToValueAtTime(0.55, t0 + 0.25);
  g.gain.exponentialRampToValueAtTime(0.08, t0 + 2.1);
  src.connect(filt); filt.connect(g); g.connect(master);
  src.start(t0);
  // A short three-note horn over the roar.
  [392, 523, 659].forEach((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = f;
    const og = ctx.createGain();
    const s = t0 + i * 0.12;
    og.gain.setValueAtTime(0, s);
    og.gain.linearRampToValueAtTime(0.07, s + 0.03);
    og.gain.exponentialRampToValueAtTime(0.001, s + 0.5);
    osc.connect(og); og.connect(master);
    osc.start(s); osc.stop(s + 0.55);
  });
}

export function saveSound() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(880, t0);
  osc.frequency.exponentialRampToValueAtTime(440, t0 + 0.18);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + 0.22);
}
