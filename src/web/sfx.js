// Lightweight Web Audio SFX synthesizer for minigames (zero external audio files)

let ctx = null;
let muted = false;

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function setSfxMuted(val) {
  muted = Boolean(val);
}

export function isSfxMuted() {
  return muted;
}

function playTone(freq, durationSec, type = 'sine', gainVal = 0.14, slideTo = null) {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo != null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + durationSec);
  }
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export const sfx = {
  tapGood() {
    playTone(660, 0.09, 'triangle', 0.15, 880);
  },
  tapGreat() {
    playTone(880, 0.08, 'triangle', 0.16);
    setTimeout(() => playTone(1320, 0.14, 'sine', 0.16), 55);
  },
  tapBad() {
    playTone(260, 0.14, 'sawtooth', 0.09, 170);
  },
  tapHazard() {
    playTone(180, 0.18, 'sawtooth', 0.13, 95);
    setTimeout(() => playTone(140, 0.2, 'square', 0.1, 80), 90);
  },
  countdown(isGo = false) {
    if (isGo) {
      playTone(880, 0.22, 'triangle', 0.18, 1175);
    } else {
      playTone(523.25, 0.1, 'sine', 0.13);
    }
  },
  amidaOk() {
    playTone(587.33, 0.09, 'triangle', 0.15);
    setTimeout(() => playTone(880, 0.16, 'triangle', 0.16), 70);
  },
  amidaNg() {
    playTone(280, 0.18, 'sawtooth', 0.09, 200);
  },
  burst() {
    // Soft low pop + shimmering high chime for Ch.3 firework burst
    playTone(150, 0.28, 'sine', 0.22, 48);
    setTimeout(() => playTone(1046.5, 0.24, 'triangle', 0.11, 784), 45);
  },
  flashNote(index) {
    // 4-note pentatonic / major arpeggio: C5, E5, G5, C6
    const notes = [523.25, 659.25, 783.99, 1046.5];
    playTone(notes[index % notes.length], 0.19, 'triangle', 0.16);
  },
  rouletteTick() {
    playTone(720, 0.025, 'square', 0.045);
  },
  rouletteLand(isMax = false) {
    playTone(523.25, 0.12, 'triangle', 0.15);
    setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.15), 80);
    setTimeout(() => playTone(783.99, 0.14, 'triangle', 0.16), 160);
    if (isMax) {
      setTimeout(() => playTone(1046.5, 0.32, 'triangle', 0.18), 240);
    }
  },
  vnClick() {
    playTone(540, 0.035, 'sine', 0.05);
  },
  actBanner() {
    playTone(523.25, 0.2, 'triangle', 0.1);
    setTimeout(() => playTone(783.99, 0.28, 'sine', 0.09), 90);
  },
  afterglowApplause() {
    const c = ensureCtx();
    if (!c || isAudioMuted()) return;
    const now = c.currentTime;
    const len = Math.floor(c.sampleRate * 4.5);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.sin(Math.min(1, t * 4) * Math.PI * 0.5) * (1 - t * 0.85);
      const clapMod = 0.55 + 0.45 * Math.sin(i * 0.0021) * Math.sin(i * 0.0037);
      data[i] = (Math.random() * 2 - 1) * env * clapMod;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.Q.setValueAtTime(0.9, now);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
    src.connect(bp);
    bp.connect(g);
    g.connect(c.destination);
    src.start(now);
  },
};
