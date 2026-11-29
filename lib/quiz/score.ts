import { QUIZ_EFFECTS, type QuizEffect } from "./schema";

export type SoundNote = { at: number; hz: number; duration: number; volume: number; wave: OscillatorType; endHz?: number };
export function quizScore(kind: QuizEffect | "correct" | "test", reduced = false): SoundNote[] {
  if (kind === "test") return [660, 880].map((hz, i) => ({ at: i * .18, hz, duration: .3, volume: .1, wave: "sine" }));
  const index = kind === "correct" ? 0 : QUIZ_EFFECTS.indexOf(kind);
  const root = kind === "correct" ? 261.63 : [261.63, 293.66, 329.63, 349.23, 392, 293.66, 261.63][index % 7];
  const notes: SoundNote[] = [];
  const add = (at: number, semitone: number, duration: number, volume: number, wave: OscillatorType = "sine") => notes.push({ at, hz: root * 2 ** (semitone / 12), duration, volume, wave });
  if (reduced) { [0, 4, 7].forEach(n => add(0, n + 12, .22, .045)); return notes; }
  const motifs = [[0,4,7,12,7,16], [0,7,4,7,12,16], [0,2,4,7,11,12], [7,4,0,4,7,12], [0,4,7,12,16,19], [0,7,12,16,12,19], [0,4,7,4,2,7]];
  const melody = kind === "correct" ? [7,7,12,16,19,24] : motifs[index % motifs.length];
  const step = kind === "correct" ? .16 : .26;
  melody.forEach((n, i) => {
    const at = i * step;
    add(at, n + 12, .23, .065, index % 3 ? "triangle" : "sine");
    add(at + .07, n + 24, .27, .018); // Bell overtone and a quiet echo.
    add(at + .14, n + 12, .18, .014);
  });
  // Warm bass pulses and gentle pitched percussion under the melody.
  for (let i = 0; i < 6; i++) {
    add(i * .26, i % 2 ? -5 : -12, .22, .055, "triangle");
    notes.push({ at: i * .26, hz: 150, endHz: 55, duration: .1, volume: .045, wave: "sine" });
  }
  if (["spinner", "slots", "dice", "yut"].includes(kind)) {
    for (let i = 0; i < 11; i++) notes.push({ at: .04 + i * .12, hz: 900 + i * 35, endHz: 320, duration: .045, volume: .026, wave: "triangle" });
  }
  if (kind === "coin" || kind === "rocket") notes.push({ at: .15, hz: root, endHz: root * 4, duration: .65, volume: .035, wave: "sine" });
  const revealAt = kind === "correct" ? 1.12 : 1.88;
  [0, 4, 7, 12].forEach((n, i) => {
    add(revealAt + i * .025, n + 12, .48, .043);
    add(revealAt + .12 + i * .025, n + 24, .32, .012);
  });
  return notes;
}
