/**
 * Síntesis ligera de sonidos tácticos con Web Audio API (sin archivos externos).
 * Apagado por defecto (`enabled = false`). Persiste en localStorage bajo `mancosquad_sound`.
 */

const STORAGE_KEY = 'mancosquad_sound';
let audioCtx = null;

function readInitialEnabled() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let soundEnabled = readInitialEnabled();

function getContext() {
  if (!soundEnabled) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, { duration = 0.08, type = 'triangle', gain = 0.06, delay = 0, slideTo = null } = {}) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + duration);
    }
    vol.gain.setValueAtTime(0.0001, start);
    vol.gain.linearRampToValueAtTime(gain, start + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(vol);
    vol.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // ignorar errores de Web Audio
  }
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(flag) {
  soundEnabled = Boolean(flag);
  try {
    window.localStorage.setItem(STORAGE_KEY, soundEnabled ? '1' : '0');
  } catch {
    // ignorar
  }
  return soundEnabled;
}

export function toggleSound() {
  const next = setSoundEnabled(!soundEnabled);
  if (next) {
    playTap();
  }
  return next;
}

export function playTap() {
  playTone(540, { duration: 0.065, type: 'triangle', gain: 0.045, slideTo: 680 });
}

export function playFlip() {
  playTone(320, { duration: 0.09, type: 'sine', gain: 0.05, slideTo: 620 });
}

export function playAirdropOpen() {
  const ctx = getContext();
  if (!ctx) return;
  // Ráfaga de aire filtrada, tirón de la lona y golpe de la caja.
  try {
    const t = ctx.currentTime;
    const wind = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    wind.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, t);
    filter.frequency.exponentialRampToValueAtTime(270, t + 0.67);
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0, t);
    for (const [s, level] of [[0.24, 0.14], [0.33, 0.06], [0.38, 0.23], [0.7, 0]]) {
      volume.gain.linearRampToValueAtTime(level, t + s);
    }
    wind.connect(filter).connect(volume).connect(ctx.destination);
    wind.start(t);
    wind.stop(t + 0.71);
    playTone(160, { duration: 0.26, gain: 0.1, delay: 0.6, slideTo: 42 });
    playTone(940, { duration: 0.18, type: 'sine', gain: 0.035, delay: 0.67 });
  } catch {
    playTap();
  }
}

export function playChickenDinner() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, { duration: idx === 3 ? 0.38 : 0.16, type: 'triangle', gain: 0.055, delay: idx * 0.11 });
  });
}
