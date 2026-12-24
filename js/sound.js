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
  playTone(220, { duration: 0.14, type: 'triangle', gain: 0.065, slideTo: 180 });
  playTone(440, { duration: 0.16, type: 'triangle', gain: 0.06, delay: 0.12, slideTo: 660 });
  playTone(880, { duration: 0.24, type: 'sine', gain: 0.05, delay: 0.24, slideTo: 1046 });
}

export function playChickenDinner() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, { duration: idx === 3 ? 0.38 : 0.16, type: 'triangle', gain: 0.055, delay: idx * 0.11 });
  });
}
