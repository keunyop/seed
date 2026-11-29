"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QUIZ_EFFECTS, type QuizEffect } from "./schema";

// Synthesized locally: no downloads, autoplay, microphone or external service.
export function useQuizAudio() {
  const context = useRef<AudioContext | null>(null);
  const voices = useRef<OscillatorNode[]>([]);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const stop = useCallback(() => {
    for (const voice of voices.current) { try { voice.stop(); } catch { /* Already ended. */ } }
    voices.current = [];
  }, []);
  const unlock = useCallback(() => {
    if (mutedRef.current) return;
    try {
      context.current ??= new AudioContext();
      if (context.current.state === "suspended") void context.current.resume().catch(() => {});
    } catch { /* Sound is optional on unsupported devices. */ }
  }, []);
  const play = useCallback((kind: QuizEffect | "correct", reduced = false) => {
    stop();
    const ctx = context.current;
    if (mutedRef.current || !ctx || ctx.state !== "running") return;
    const index = kind === "correct" ? 0 : QUIZ_EFFECTS.indexOf(kind);
    const base = 260 + index * 28;
    const notes = kind === "correct" ? [523, 659, 784, 1047, 784, 1047]
      : reduced ? [base * 2] : [base, base * 1.25, base * 1.5, base * 1.25, base * 1.5, base * 2];
    notes.forEach((frequency, i) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + 0.02 + i * (kind === "correct" ? 0.13 : 0.34);
      const duration = kind === "correct" ? 0.32 : 0.22;
      oscillator.type = kind === "correct" || index % 2 === 0 ? "sine" : "triangle";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.055, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); voices.current = voices.current.filter((v) => v !== oscillator); };
      voices.current.push(oscillator);
      oscillator.start(start); oscillator.stop(start + duration + 0.03);
    });
  }, [stop]);
  const toggle = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) stop(); else unlock();
  }, [stop, unlock]);
  useEffect(() => () => { stop(); void context.current?.close().catch(() => {}); context.current = null; }, [stop]);
  return { muted, toggle, unlock, play, stop };
}
