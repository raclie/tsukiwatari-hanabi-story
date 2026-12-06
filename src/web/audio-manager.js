import { setSfxMuted } from './sfx.js?v=20261207d';

/**
 * 和風アンビエントBGM統合マネージャー
 * - Web Audio API で温かな和音パッド＋ローパス撥弦（琴/アコギ風）＋空間ディレイ残響の和風アンビエントBGMを合成
 */
let audioCtx = null;
let bgmMaster = null;
let bgmDry = null;
let bgmWet = null;
let muted = false;
let currentTheme = 'silent';
let bgmTimer = null;
let bgmStep = 0;
let unlocked = false;

const NORMAL_BGM_VOL = 0.24;

function ensureCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    bgmMaster = audioCtx.createGain();
    bgmMaster.gain.value = muted ? 0 : NORMAL_BGM_VOL;
    bgmMaster.connect(audioCtx.destination);

    // Warm master low-pass filter so synth tones never sound harsh or tinny
    const masterFilter = audioCtx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 2400;
    masterFilter.Q.value = 0.7;
    masterFilter.connect(bgmMaster);

    bgmDry = audioCtx.createGain();
    bgmDry.gain.value = 0.82;
    bgmDry.connect(masterFilter);

    // Gentle dual-tap feedback delay for warm evening hall ambiance
    const delayA = audioCtx.createDelay(1.0);
    delayA.delayTime.value = 0.28;
    const delayB = audioCtx.createDelay(1.0);
    delayB.delayTime.value = 0.43;
    const fbA = audioCtx.createGain();
    fbA.gain.value = 0.32;
    const fbB = audioCtx.createGain();
    fbB.gain.value = 0.26;
    const wetFilter = audioCtx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1400;

    bgmWet = audioCtx.createGain();
    bgmWet.gain.value = 0.36;
    bgmWet.connect(delayA);
    bgmWet.connect(delayB);
    delayA.connect(fbA);
    fbA.connect(delayB);
    delayB.connect(fbB);
    fbB.connect(delayA);
    delayA.connect(wetFilter);
    delayB.connect(wetFilter);
    wetFilter.connect(masterFilter);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  ensureCtx();
  if (currentTheme !== 'silent' && !bgmTimer && !muted) {
    startBgmLoop();
  }
}

export function isAudioMuted() {
  return muted;
}

export function setAudioMuted(nextMuted) {
  muted = Boolean(nextMuted);
  setSfxMuted(muted);
  if (bgmMaster && audioCtx) {
    bgmMaster.gain.setTargetAtTime(muted ? 0 : NORMAL_BGM_VOL, audioCtx.currentTime, 0.08);
  }
  if (muted) {
    stopVoice();
  } else if (currentTheme !== 'silent' && !bgmTimer && unlocked) {
    startBgmLoop();
  }
}

export function stopVoice() {
  // ボイス再生は無効化済み（BGM・効果音・花火音に統一）
}

export function playVoice() {
  // ボイス再生は無効化（BGM・効果音・花火音に統一）
}

// Japanese pentatonic frequencies
const N = {
  D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4s: 369.99, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5s: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
  D6: 1174.66, E6: 1318.51,
};

const THEMES = {
  crawl: {
    stepMs: 760,
    chords: [
      [N.D3, N.A3, N.E4],
      [N.G3, N.D4, N.A4],
      [N.E3, N.B3, N.G4],
      [N.A3, N.E4, N.A4],
    ],
    arp: [
      N.D4, null, N.A4, null, N.E5, null, null, N.D5,
      N.B4, null, N.G4, null, N.A4, null, N.E4, null,
    ],
    flute: [
      N.A4, null, null, N.D5, null, null, N.E5, null,
      null, N.B4, null, null, N.A4, null, null, null,
    ],
    brass: true,
    taiko: false,
    crawlDrum: true,
    furin: true,
    padVol: 0.082,
    pluckDecay: 2.4,
  },
  spring: {
    stepMs: 600,
    chords: [
      [N.D3, N.A3, N.E4],
      [N.G3, N.D4, N.A4],
      [N.E3, N.B3, N.G4],
      [N.A3, N.E4, N.B4],
    ],
    arp: [
      N.A4, null, N.E4, N.G4, N.B4, null, N.A4, null,
      N.D5, null, N.B4, N.A4, N.G4, null, N.E4, null,
    ],
    flute: [
      null, null, null, null, N.D5, null, null, null,
      null, null, null, null, N.A4, null, null, null,
    ],
    taiko: false,
    furin: false,
    padVol: 0.075,
    pluckDecay: 1.5,
  },
  town: {
    stepMs: 360,
    chords: [
      [N.D3, N.A3, N.D4],
      [N.G3, N.B3, N.D4],
      [N.E3, N.G3, N.B3],
      [N.A3, N.D4, N.E4],
    ],
    arp: [
      N.D4, N.G4, N.A4, null, N.B4, N.A4, N.G4, null,
      N.D4, N.E4, N.G4, N.A4, N.D5, null, N.B4, null,
    ],
    flute: [
      null, null, null, null, null, null, null, null,
      N.E5, null, null, null, N.D5, null, null, null,
    ],
    taiko: true,
    furin: false,
    padVol: 0.055,
    pluckDecay: 0.55,
  },
  eve: {
    stepMs: 740,
    chords: [
      [N.E3, N.B3, N.G4],
      [N.D3, N.A3, N.F4s],
      [N.G3, N.D4, N.B4],
      [N.A3, N.E4, N.A4],
    ],
    arp: [
      N.B4, null, null, N.A4, N.G4, null, N.E4, null,
      N.D5, null, N.B4, null, N.A4, null, N.G4, null,
    ],
    flute: [
      N.E5, null, null, null, null, null, null, null,
      N.D5, null, null, null, N.B4, null, null, null,
    ],
    taiko: false,
    furin: true,
    padVol: 0.09,
    pluckDecay: 2.1,
  },
  ending: {
    stepMs: 620,
    chords: [
      [N.D3, N.A3, N.F4s],
      [N.G3, N.D4, N.B4],
      [N.B3, N.F4s, N.D5],
      [N.A3, N.E4, N.A4],
    ],
    arp: [
      N.D5, null, N.A4, N.B4, N.D5, null, N.F5s, null,
      N.E5, null, N.D5, N.B4, N.A4, null, N.F4s, null,
    ],
    flute: [
      N.F5s, null, null, null, N.G5, null, null, null,
      N.A5, null, null, null, N.E5, null, null, null,
    ],
    taiko: false,
    furin: true,
    padVol: 0.085,
    pluckDecay: 1.9,
  },
  minigame: {
    stepMs: 360,
    chords: [
      [N.C4, N.G4, N.D5],
      [N.A3, N.E4, N.A4],
      [N.F3, N.C4, N.A4],
      [N.G3, N.D4, N.B4],
    ],
    arp: [
      N.E5, N.D5, N.C5, N.A4, N.G4, N.A4, N.C5, N.D5,
      N.E5, null, N.G5, N.E5, N.D5, N.C5, N.A4, N.G4,
    ],
    flute: null,
    taiko: true,
    furin: false,
    padVol: 0.06,
    pluckDecay: 0.85,
  },
};

function playWarmPad(freqs, durationSec, vol, brassy = false) {
  const c = ensureCtx();
  if (!c || !bgmDry || muted) return;
  const now = c.currentTime;
  for (const freq of freqs) {
    if (!Number.isFinite(freq)) continue;
    const osc = c.createOscillator();
    const gain = c.createGain();
    if (brassy) {
      // Deep, warm, spacious nocturnal swell (subtle triangle overtone, zero harsh brass)
      const filter = c.createBiquadFilter();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.linearRampToValueAtTime(520, now + 0.95);
      filter.frequency.exponentialRampToValueAtTime(260, now + durationSec);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.82, now + 0.75);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
    }
    gain.connect(bgmDry);
    gain.connect(bgmWet);
    osc.start(now);
    osc.stop(now + durationSec + 0.08);
  }
}

function playKotoPluck(freq, vol, decay) {
  if (!Number.isFinite(freq)) return;
  const c = ensureCtx();
  if (!c || !bgmDry || muted) return;
  const now = c.currentTime;

  // Fundamental + subtle 2nd harmonic with gentle attack pitch settle
  const osc1 = c.createOscillator();
  const osc2 = c.createOscillator();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq * 1.004, now);
  osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.035);
  osc2.frequency.setValueAtTime(freq * 2, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, now);
  filter.frequency.exponentialRampToValueAtTime(420, now + decay);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

  const g2 = c.createGain();
  g2.gain.value = 0.22;

  osc1.connect(filter);
  osc2.connect(g2);
  g2.connect(filter);
  filter.connect(gain);
  gain.connect(bgmDry);
  gain.connect(bgmWet);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + decay + 0.05);
  osc2.stop(now + decay + 0.05);
}

function playSoftTaiko(accent = false) {
  const c = ensureCtx();
  if (!c || !bgmDry || muted) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(accent ? 120 : 96, now);
  osc.frequency.exponentialRampToValueAtTime(46, now + 0.16);
  gain.gain.setValueAtTime(accent ? 0.11 : 0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  osc.connect(gain);
  gain.connect(bgmDry);
  osc.start(now);
  osc.stop(now + 0.2);
}

// Soft Japanese shinobue-style flute with gentle vibrato
function playSoftFlute(freq, durationSec, vol = 0.055) {
  if (!Number.isFinite(freq)) return;
  const c = ensureCtx();
  if (!c || !bgmDry || muted) return;
  const now = c.currentTime;

  const osc1 = c.createOscillator();
  const osc2 = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  const g2 = c.createGain();

  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq * 0.992, now);
  osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.14);
  osc2.frequency.setValueAtTime(freq * 2, now);
  g2.gain.value = 0.12;

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(5.1, now);
  lfoGain.gain.setValueAtTime(0.0001, now);
  lfoGain.gain.linearRampToValueAtTime(freq * 0.0055, now + 0.45);
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1750, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.22);
  gain.gain.setValueAtTime(vol * 0.85, now + Math.max(0.28, durationSec * 0.65));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc1.connect(filter);
  osc2.connect(g2);
  g2.connect(filter);
  filter.connect(gain);
  gain.connect(bgmDry);
  gain.connect(bgmWet);

  osc1.start(now);
  osc2.start(now);
  lfo.start(now);
  osc1.stop(now + durationSec + 0.08);
  osc2.stop(now + durationSec + 0.08);
  lfo.stop(now + durationSec + 0.08);
}

// Delicate glass furin (wind chime) shimmer
function playFurinChime(freq, vol = 0.022) {
  if (!Number.isFinite(freq)) return;
  const c = ensureCtx();
  if (!c || !bgmWet || muted) return;
  const now = c.currentTime;
  const partials = [
    { mult: 1.0, g: 1.0, dec: 1.8 },
    { mult: 2.756, g: 0.22, dec: 0.95 },
  ];
  for (const p of partials) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * p.mult, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * p.g, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dec);
    osc.connect(gain);
    gain.connect(bgmWet);
    osc.start(now);
    osc.stop(now + p.dec + 0.05);
  }
}

function stopBgmLoop() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

function startBgmLoop() {
  stopBgmLoop();
  const cfg = THEMES[currentTheme];
  if (!cfg || muted) return;
  bgmStep = 0;

  const tick = () => {
    if (muted || currentTheme === 'silent') return;
    const t = THEMES[currentTheme];
    if (!t) return;
    const idx = bgmStep % t.arp.length;
    if (idx % 4 === 0) {
      const chordIdx = Math.floor(idx / 4) % t.chords.length;
      playWarmPad(t.chords[chordIdx], (t.stepMs * 4.4) / 1000, t.padVol, Boolean(t.brass));
    }
    const note = t.arp[idx];
    if (note) {
      playKotoPluck(note, 0.095, t.pluckDecay);
    }
    if (t.flute && t.flute[idx]) {
      const fDur = currentTheme === 'crawl' ? (t.stepMs * 2.4) / 1000 : (t.stepMs * 3.4) / 1000;
      const fVol = currentTheme === 'crawl' ? 0.064 : currentTheme === 'ending' ? 0.062 : 0.048;
      playSoftFlute(t.flute[idx], fDur, fVol);
    }
    if (t.furin && (idx === 0 || idx === 8)) {
      playFurinChime(idx === 0 ? N.E6 : N.D6, 0.02);
    }
    if (t.crawlDrum && idx % 4 === 0) {
      playSoftTaiko(idx % 8 === 0);
    }
    if (t.taiko && idx % 2 === 0) {
      playSoftTaiko(idx % 4 === 0);
    }
    bgmStep += 1;
  };

  tick();
  bgmTimer = setInterval(tick, cfg.stepMs);
}

let bgmFadeTimer = null;

export function fadeOutBgm(durationMs = 1100, nextTheme = null) {
  if (bgmFadeTimer) {
    clearTimeout(bgmFadeTimer);
    bgmFadeTimer = null;
  }
  stopBgmLoop();
  if (bgmMaster && audioCtx && !muted) {
    const now = audioCtx.currentTime;
    const sec = Math.max(0.2, durationMs / 1000);
    bgmMaster.gain.cancelScheduledValues(now);
    bgmMaster.gain.setValueAtTime(bgmMaster.gain.value, now);
    bgmMaster.gain.linearRampToValueAtTime(0.0001, now + sec);
  }
  bgmFadeTimer = setTimeout(() => {
    bgmFadeTimer = null;
    if (bgmMaster && audioCtx && !muted) {
      bgmMaster.gain.cancelScheduledValues(audioCtx.currentTime);
      bgmMaster.gain.setValueAtTime(NORMAL_BGM_VOL, audioCtx.currentTime);
    }
    if (nextTheme) {
      currentTheme = 'silent';
      setBgmTheme(nextTheme);
    } else {
      currentTheme = 'silent';
    }
  }, durationMs + 60);
}

export function setBgmTheme(theme) {
  if (bgmFadeTimer) {
    clearTimeout(bgmFadeTimer);
    bgmFadeTimer = null;
  }
  if (bgmMaster && audioCtx && !muted && theme !== 'silent') {
    bgmMaster.gain.cancelScheduledValues(audioCtx.currentTime);
    bgmMaster.gain.setTargetAtTime(NORMAL_BGM_VOL, audioCtx.currentTime, 0.15);
  }
  if (currentTheme === theme && (theme === 'silent' || bgmTimer)) return;
  currentTheme = theme;
  if (theme === 'silent') {
    stopBgmLoop();
    return;
  }
  if (unlocked && !muted && !document.hidden) {
    startBgmLoop();
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopBgmLoop();
      if (bgmMaster && audioCtx) {
        bgmMaster.gain.setTargetAtTime(0, audioCtx.currentTime, 0.06);
      }
    } else if (unlocked && !muted && currentTheme !== 'silent') {
      if (bgmMaster && audioCtx) {
        bgmMaster.gain.setTargetAtTime(NORMAL_BGM_VOL, audioCtx.currentTime, 0.12);
      }
      startBgmLoop();
    }
  });
}
