// Tiny WebAudio synth: no assets, no network. Every sound is a few
// oscillators shaped into a parcel-yard clatter — steps, bow twangs,
// spike snaps, brute slams and the delivery fanfare.

let ctx = null;
function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
function noise(dur, gain = 0.08, delay = 0) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const g = a.createGain();
  g.gain.value = gain;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t0);
}

export const sfx = {
  select(muted) { if (!muted) tone(660, 0.07, 'triangle', 0.06); },
  step(muted) { if (!muted) { tone(180, 0.08, 'sine', 0.05, 120); noise(0.05, 0.03); } },
  bow(muted) { if (!muted) tone(900, 0.16, 'sawtooth', 0.05, 240); },
  hit(muted) { if (!muted) { tone(140, 0.18, 'square', 0.09, 70); noise(0.12, 0.09); } },
  trap(muted) { if (!muted) { tone(1500, 0.1, 'square', 0.06, 500); tone(2100, 0.12, 'square', 0.05, 700, 0.05); } },
  plant(muted) { if (!muted) { tone(320, 0.12, 'triangle', 0.09, 180); noise(0.08, 0.05, 0.03); } },
  slam(muted) { if (!muted) { tone(70, 0.35, 'sine', 0.22, 38); noise(0.25, 0.14); } },
  down(muted) { if (!muted) tone(420, 0.4, 'triangle', 0.1, 90); },
  turn(muted) { if (!muted) { tone(523, 0.1, 'triangle', 0.07); tone(784, 0.14, 'triangle', 0.07, null, 0.09); } },
  win(muted) {
    if (muted) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.11, null, i * 0.13));
  },
  lose(muted) {
    if (muted) return;
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.16));
  },
};
