// Synthesized WebAudio SFX — no audio assets, works offline.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, { gain = 0.1, freq = 900, delay = 0 } = {}) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); },
  draw() { noise(0.12, { gain: 0.05, freq: 2400 }); },
  play() { noise(0.16, { gain: 0.09, freq: 1400 }); tone(320, 0.12, { type: 'triangle', gain: 0.07, slide: 160 }); },
  hit(big = false) { tone(big ? 90 : 130, 0.22, { type: 'sawtooth', gain: 0.14, slide: -60 }); noise(0.14, { gain: 0.1, freq: 500 }); },
  shield() { tone(520, 0.18, { type: 'sine', gain: 0.1 }); tone(780, 0.22, { type: 'sine', gain: 0.07, delay: 0.05 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.24, { type: 'sine', gain: 0.08, delay: i * 0.07 })); },
  pair() { tone(880, 0.16, { type: 'triangle', gain: 0.1 }); tone(1174, 0.22, { type: 'triangle', gain: 0.1, delay: 0.08 }); },
  pact() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.1, delay: i * 0.06 })); },
  lastLight() { [262, 392, 523, 1046].forEach((f, i) => tone(f, 0.5, { type: 'sine', gain: 0.1, delay: i * 0.09 })); },
  clock() { tone(196, 0.3, { type: 'square', gain: 0.05 }); tone(196, 0.3, { type: 'square', gain: 0.05, delay: 0.18 }); },
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.11, delay: i * 0.11 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, { type: 'sine', gain: 0.1, delay: i * 0.14 })); },
};
