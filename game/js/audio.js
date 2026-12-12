// audio.js — all sound is synthesized with WebAudio. No audio files:
// a short blip per step, chimes for pickups, a low thud for traps,
// a click for doors and a little arpeggio for clearing a floor.

let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function initAudio() {
  ac();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, when) {
  if (muted) return;
  const audio = ac();
  if (!audio) return;
  const t0 = audio.currentTime + (when || 0);
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() {
    tone(190 + Math.random() * 30, 0.07, "triangle", 0.06);
  },
  key() {
    tone(880, 0.12, "sine", 0.14);
    tone(1318, 0.18, "sine", 0.12, 0.08);
  },
  oil() {
    tone(520, 0.15, "sine", 0.12);
    tone(780, 0.2, "sine", 0.1, 0.07);
  },
  door() {
    tone(140, 0.18, "square", 0.08);
    tone(420, 0.12, "triangle", 0.1, 0.1);
  },
  locked() {
    tone(110, 0.12, "square", 0.1);
    tone(98, 0.14, "square", 0.1, 0.09);
  },
  trap() {
    tone(90, 0.3, "sawtooth", 0.14);
    tone(65, 0.35, "sawtooth", 0.12, 0.05);
  },
  clear() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, "sine", 0.12, i * 0.11));
  },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, "sine", 0.13, i * 0.13));
  },
};
