// Tone.js 音效：使用者按下按鈕後才啟動（瀏覽器規定）
const TONE_URL = 'https://cdn.jsdelivr.net/npm/tone@15.0.4/+esm';

let Tone = null;
let ready = false;
let enabled = false;
let s = {};
let meter = null;

export const isEnabled = () => enabled;

export async function enable() {
  try {
    if (!Tone) Tone = await import(TONE_URL);
    await Tone.start();
    if (!ready) setup();
    Tone.getDestination().mute = false;
    enabled = true;
  } catch (e) {
    console.warn('音效無法啟動', e);
    enabled = false;
  }
  return enabled;
}

export function disable() {
  enabled = false;
  if (Tone) Tone.getDestination().mute = true;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

function setup() {
  ready = true;
  const dest = Tone.getDestination();
  meter = new Tone.Meter({ normalRange: true, smoothing: 0.8 });
  dest.connect(meter);
  dest.volume.value = -4;

  const reverb = new Tone.Reverb({ decay: 5, wet: 0.35 }).toDestination();
  const delay = new Tone.FeedbackDelay('8n', 0.25).connect(reverb);

  // 背景氛圍：緩慢和弦
  s.pad = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsine', count: 3, spread: 18 },
    envelope: { attack: 2.5, decay: 1, sustain: 0.6, release: 5 },
  }).connect(reverb);
  s.pad.volume.value = -30;
  const chords = [['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['G2', 'D3', 'B3']];
  let ci = 0;
  const transport = Tone.getTransport();
  transport.bpm.value = 60;
  new Tone.Loop((time) => {
    s.pad.triggerAttackRelease(chords[ci++ % chords.length], '3m', time);
  }, '4m').start(0);
  transport.start();

  s.blip = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.12, sustain: 0, release: 0.1 } }).connect(delay);
  s.blip.volume.value = -14;

  s.bell = new Tone.PolySynth(Tone.FMSynth, { harmonicity: 3, modulationIndex: 6, envelope: { attack: 0.01, decay: 0.8, sustain: 0, release: 1.2 } }).connect(reverb);
  s.bell.volume.value = -16;

  s.noise = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.3, decay: 0.6, sustain: 0, release: 0.4 } });
  const nf = new Tone.AutoFilter({ frequency: 0.6, baseFrequency: 300, octaves: 4 }).connect(reverb).start();
  s.noise.connect(nf);
  s.noise.volume.value = -18;

  s.thump = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 4, envelope: { attack: 0.001, decay: 0.25, sustain: 0 } }).toDestination();
  s.thump.volume.value = -12;

  s.click = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.05, release: 0.01 }, harmonicity: 5.1, resonance: 3000 }).toDestination();
  s.click.volume.value = -28;

  s.buzz = new Tone.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.01, decay: 0.3, sustain: 0.2, release: 0.2 } }).toDestination();
  s.buzz.volume.value = -24;
}

const now = () => Tone.now();
const ok = () => enabled && ready;

export const sfx = {
  click() { if (ok()) s.blip.triggerAttackRelease('C6', '32n', now()); },
  hover() { if (ok()) s.click.triggerAttackRelease('64n', now(), 0.3); },
  open() {
    if (!ok()) return;
    const t = now();
    s.noise.triggerAttackRelease('1n', t);
    ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => s.bell.triggerAttackRelease(n, '8n', t + 0.25 + i * 0.09));
  },
  close() {
    if (!ok()) return;
    const t = now();
    ['E5', 'C5', 'G4'].forEach((n, i) => s.blip.triggerAttackRelease(n, '16n', t + i * 0.07));
  },
  card() { if (ok()) { s.thump.triggerAttackRelease('C3', '16n', now()); s.blip.triggerAttackRelease('G6', '64n', now() + 0.03); } },
  locked() {
    if (!ok()) return;
    const t = now();
    s.buzz.triggerAttackRelease('A2', '16n', t);
    s.buzz.triggerAttackRelease('A2', '16n', t + 0.18);
  },
  press() {
    if (!ok()) return;
    const t = now();
    for (let i = 0; i < 6; i++) {
      s.thump.triggerAttackRelease(i % 2 ? 'G1' : 'C2', '16n', t + i * 0.16);
      s.click.triggerAttackRelease('32n', t + i * 0.16 + 0.08, 0.6);
    }
  },
  talk() {
    if (!ok()) return;
    const t = now();
    const notes = ['E5', 'G5', 'A5', 'D5', 'C6', 'B4'];
    for (let i = 0; i < 5; i++) s.blip.triggerAttackRelease(notes[(Math.random() * notes.length) | 0], '64n', t + i * 0.07);
  },
  signal() {
    if (!ok()) return;
    const t = now();
    for (let i = 0; i < 8; i++) s.blip.triggerAttackRelease(i % 2 ? 'A6' : 'E6', '64n', t + i * 0.06);
    s.noise.triggerAttackRelease('2n', t + 0.2);
  },
  chime() {
    if (!ok()) return;
    const t = now();
    s.bell.triggerAttackRelease(['G5', 'C6'], '4n', t);
  },
};

/** 0~1 的即時音量（儀表板用）；未啟用時回傳 null */
export function level() {
  if (!ok() || !meter) return null;
  const v = meter.getValue();
  return Math.min(1, (Array.isArray(v) ? v[0] : v) * 4);
}

/** 用瀏覽器語音朗讀（主播播報） */
export function speak(text) {
  if (!enabled || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-TW';
  u.rate = 1.05;
  const v = speechSynthesis.getVoices().find((x) => /zh[-_]TW/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
