import { useSettings } from "./stores/settings";

/**
 * Sound effects, synthesised with Web Audio: no audio files to ship or license.
 * Every sound is a few short notes with a soft attack and release, kept quiet.
 */
export type Sound = "correct" | "wrong" | "complete" | "unlock" | "promote";

/** What played, newest last. Lets tests check sounds without listening. */
export const soundLog: Sound[] = [];

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function note(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, volume: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = c.currentTime + at;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Note frequencies (Hz).
const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, E6 = 1318.5, G6 = 1568;

/** combo raises the "correct" chime a step each time, up to five steps. */
export function play(sound: Sound, combo = 0) {
  if (!useSettings.getState().soundOn) return;
  soundLog.push(sound);
  const c = audio();
  if (!c) return;
  try {
    switch (sound) {
      case "correct": {
        const lift = 2 ** (Math.min(combo, 5) / 12);
        note(c, C6 * lift, 0, 0.18, "sine", 0.14);
        note(c, E6 * lift, 0.08, 0.3, "sine", 0.14);
        break;
      }
      case "wrong":
        note(c, 330, 0, 0.2, "triangle", 0.12);
        note(c, 262, 0.12, 0.32, "triangle", 0.12);
        break;
      case "complete":
        [C5, E5, G5, C6].forEach((f, i) => note(c, f, i * 0.1, 0.35, "triangle", 0.12));
        note(c, E6, 0.4, 0.6, "sine", 0.08);
        break;
      case "unlock":
        [G5, C6, E6, G6].forEach((f, i) => note(c, f, i * 0.06, 0.25, "sine", 0.1));
        break;
      case "promote":
        [C5, E5, G5, A5, C6, E6].forEach((f, i) => note(c, f, i * 0.08, 0.3, "square", 0.04));
        break;
    }
  } catch {
    // Audio is a nicety: never let it break a lesson.
  }
}
