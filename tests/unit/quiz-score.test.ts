import { describe, expect, it } from "vitest";
import { QUIZ_EFFECTS } from "@/lib/quiz/schema";
import { quizScore } from "@/lib/quiz/score";

describe("layered quiz music", () => {
  it("provides distinct melodies, bass and a reveal chord inside the animation window", () => {
    const scores = QUIZ_EFFECTS.map(effect => quizScore(effect));
    expect(new Set(scores.map(score => JSON.stringify(score))).size).toBe(QUIZ_EFFECTS.length);
    for (const score of [...scores, quizScore("correct")]) {
      expect(score.length).toBeGreaterThan(30);
      expect(score.some(note => note.hz < 200)).toBe(true);
      expect(score.some(note => note.hz > 1000)).toBe(true);
      expect(Math.max(...score.map(note => note.at + note.duration))).toBeLessThan(2.7);
      // Sum of peak gains bounds the actual mix even when notes overlap.
      for (let at = 0; at < 2.7; at += .01) {
        const bound = score.filter(note => note.at <= at && at <= note.at + note.duration).reduce((sum, note) => sum + note.volume, 0);
        expect(bound).toBeLessThan(.8);
      }
    }
  });
  it("uses a short chord for reduced motion and a two-note confirmation", () => {
    expect(quizScore("dice", true)).toHaveLength(3);
    expect(quizScore("dice", true).every(note => note.duration <= .25)).toBe(true);
    expect(quizScore("test")).toHaveLength(2);
  });
});
