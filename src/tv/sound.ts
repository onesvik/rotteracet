import type { SlotTier } from "../content/wheel";

/**
 * Sounds made in code with Web Audio; no files. Browsers only allow sound after a click
 * in the window, so the TV asks for one and calls `unlockSound`.
 */
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();

export function soundReady(): boolean {
  return ctx?.state === "running";
}

export function onSoundChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function unlockSound(): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume().then(() => {
      listeners.forEach((l) => {
        l();
      });
    });
  } catch {
    // No audio on this device; the game works without it.
  }
}

function tone(
  frequency: number,
  start: number,
  duration: number,
  { type = "sine", volume = 0.2 }: { type?: OscillatorType; volume?: number } = {},
): void {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

function noise(start: number, duration: number, volume: number): void {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + start;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Audio noise only; game randomness never uses Math.random.
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  source.buffer = buffer;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

/** A card passing the marker. */
export function tick(): void {
  tone(2200, 0, 0.03, { type: "square", volume: 0.04 });
}

const NOTES = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, E6: 1318.5, G4: 392, C4: 261.63 };

/** The reel stops: the better the colour, the brighter the sound. */
export function reveal(tier: SlotTier): void {
  switch (tier) {
    case "gold":
      [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6, NOTES.E6].forEach((f, i) => {
        tone(f, i * 0.09, 0.5, { type: "triangle", volume: 0.25 });
      });
      tone(NOTES.C6 * 2, 0.5, 0.8, { volume: 0.08 });
      return;
    case "red":
    case "pink":
      [NOTES.E5, NOTES.G5, NOTES.C6].forEach((f, i) => {
        tone(f, i * 0.1, 0.4, { type: "triangle", volume: 0.2 });
      });
      return;
    case "purple":
      [NOTES.C5, NOTES.G5].forEach((f, i) => {
        tone(f, i * 0.12, 0.4, { type: "triangle", volume: 0.2 });
      });
      return;
    case "blue":
      tone(NOTES.G5, 0, 0.35, { volume: 0.18 });
      return;
    case "lightBlue":
      tone(NOTES.E5, 0, 0.2, { type: "triangle", volume: 0.15 });
      tone(NOTES.C5, 0.15, 0.35, { type: "triangle", volume: 0.15 });
      return;
    case "grey":
      tone(NOTES.G4, 0, 0.25, { type: "sawtooth", volume: 0.08 });
      tone(NOTES.C4, 0.2, 0.6, { type: "sawtooth", volume: 0.08 });
  }
}

/** Something blowing up. */
export function explosion(): void {
  noise(0, 1.2, 0.6);
  tone(70, 0, 0.8, { type: "sine", volume: 0.4 });
}

/** Something happened: a hire, a firing. */
export function sting(good: boolean): void {
  if (good) {
    tone(NOTES.C5, 0, 0.25, { type: "triangle" });
    tone(NOTES.G5, 0.12, 0.4, { type: "triangle" });
  } else {
    tone(NOTES.E5, 0, 0.25, { type: "triangle" });
    tone(NOTES.C5 * 0.75, 0.15, 0.5, { type: "triangle" });
  }
}

let lastCoin = 0;

/** Money landing on a card while its net worth counts. Rate-limited across all cards. */
export function coin(up: boolean): void {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (now - lastCoin < 0.06) return;
  lastCoin = now;
  if (up) {
    tone(1568, 0, 0.06, { type: "square", volume: 0.05 });
    tone(2093, 0.04, 0.08, { type: "square", volume: 0.05 });
  } else {
    tone(220, 0, 0.08, { type: "triangle", volume: 0.12 });
  }
}

/** A recap step's icon popping up. */
export function pop(): void {
  tone(880, 0, 0.08, { type: "triangle", volume: 0.15 });
  tone(1320, 0.05, 0.12, { type: "triangle", volume: 0.12 });
}

/** A slot machine reel locking into place. */
export function clunk(): void {
  tone(140, 0, 0.12, { type: "square", volume: 0.12 });
  noise(0, 0.08, 0.25);
}

/** A spinner sliding into the reel: each one a step higher than the last. */
export function rise(step: number): void {
  const f = NOTES.C5 * 2 ** ((step * 2) / 12);
  tone(f, 0, 0.12, { type: "triangle", volume: 0.16 });
  tone(f * 1.5, 0.05, 0.14, { type: "triangle", volume: 0.1 });
}

/** A snare roll that swells for `seconds`, then a hit. */
export function drumroll(seconds: number): void {
  const hits = Math.floor(seconds / 0.045);
  for (let i = 0; i < hits; i++) noise(i * 0.045, 0.04, 0.08 + (0.3 * i) / hits);
  noise(seconds, 0.3, 0.5);
  tone(90, seconds, 0.35, { volume: 0.35 });
}

/** The reels launching. */
export function whoosh(): void {
  [300, 450, 650, 900].forEach((f, i) => {
    tone(f, i * 0.04, 0.18, { type: "sawtooth", volume: 0.04 });
  });
  noise(0, 0.4, 0.3);
}
