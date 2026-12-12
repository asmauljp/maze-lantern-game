// Tiny WebAudio bleeps. No audio files; every sound is an oscillator blip.

let context = null;
let muted = false;

function ensureContext() {
  if (context) return context;
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  } catch (err) {
    context = null;
  }
  return context;
}

function tone(freq, delayMs, lengthMs, type, gainValue) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const start = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(gainValue || 0.08, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + lengthMs / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + lengthMs / 1000 + 0.02);
}

export function playSound(event) {
  if (!event) return;
  if (event === 'step') tone(220, 0, 45, 'triangle', 0.025);
  else if (event === 'bump') tone(110, 0, 70, 'square', 0.03);
  else if (event === 'key') {
    tone(880, 0, 110, 'sine', 0.09);
    tone(1318, 90, 160, 'sine', 0.09);
  } else if (event === 'door') {
    tone(196, 0, 180, 'triangle', 0.1);
    tone(294, 120, 220, 'triangle', 0.1);
  } else if (event === 'locked') {
    tone(160, 0, 90, 'square', 0.05);
    tone(160, 130, 90, 'square', 0.05);
  } else if (event === 'spike') tone(1400, 0, 140, 'sawtooth', 0.06);
  else if (event === 'caught') {
    tone(392, 0, 160, 'sawtooth', 0.07);
    tone(262, 140, 240, 'sawtooth', 0.07);
  } else if (event === 'exit') {
    tone(523, 0, 160, 'sine', 0.1);
    tone(659, 130, 160, 'sine', 0.1);
    tone(784, 260, 260, 'sine', 0.1);
    tone(1046, 400, 380, 'sine', 0.1);
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
