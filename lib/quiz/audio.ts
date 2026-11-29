"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QUIZ_EFFECTS, type QuizEffect } from "./schema";

// Synthesized locally: no downloads, autoplay, microphone or external service.
export function useQuizAudio() {
  const context = useRef<AudioContext | null>(null);
  const voices = useRef<OscillatorNode[]>([]);
  const resuming = useRef<Promise<boolean> | null>(null);
  const generation = useRef(0);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const stop = useCallback(() => {
    generation.current++;
    for (const voice of voices.current) { try { voice.stop(); } catch { /* Already ended. */ } }
    voices.current = [];
  }, []);
  const unlock = useCallback(() => {
    if (mutedRef.current) return Promise.resolve(false);
    try {
      const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) { setError("이 브라우저는 소리를 지원하지 않아요."); return Promise.resolve(false); }
      if (!context.current || context.current.state === "closed") {
        const created = new Constructor();
        context.current = created;
        created.onstatechange = () => {
          if (context.current === created) setReady(created.state === "running");
        };
      }
      const ctx = context.current;
      setError("");
      if (ctx.state === "running") { setReady(true); return Promise.resolve(true); }
      if (resuming.current) return resuming.current;
      setReady(false);
      // Start resume synchronously inside the click, but wait before scheduling
      // the server-confirmed result. A slow resume must not discard its sound.
      const pending = ctx.resume().then(() => {
        if (context.current !== ctx) return false;
        const running = ctx.state === "running";
        setReady(running);
        if (!running) setError("소리 켜기를 다시 눌러 주세요.");
        return running;
      }).catch(() => {
        if (context.current === ctx) { setReady(false); setError("소리를 시작하지 못했어요. 다시 눌러 주세요."); }
        return false;
      }).finally(() => { if (resuming.current === pending) resuming.current = null; });
      resuming.current = pending;
      return pending;
    } catch {
      setReady(false); setError("소리를 시작하지 못했어요. 다시 눌러 주세요.");
      return Promise.resolve(false);
    }
  }, []);
  const play = useCallback(async (kind: QuizEffect | "correct" | "test", reduced = false) => {
    stop();
    const ticket = generation.current;
    const ctx = context.current;
    if (mutedRef.current || !ctx) return;
    if (ctx.state !== "running" && resuming.current) await resuming.current;
    if (ticket !== generation.current || mutedRef.current || context.current !== ctx) return;
    if (ctx.state !== "running") { setReady(false); return; }
    const index = kind === "correct" || kind === "test" ? 0 : QUIZ_EFFECTS.indexOf(kind);
    const base = 260 + index * 28;
    const notes = kind === "correct" ? [523, 659, 784, 1047, 784, 1047]
      : kind === "test" ? [660, 880]
      : reduced ? [base * 2] : [base, base * 1.25, base * 1.5, base * 1.25, base * 1.5, base * 2];
    notes.forEach((frequency, i) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + 0.02 + i * (kind === "correct" ? 0.13 : 0.34);
      const duration = kind === "correct" ? 0.32 : 0.22;
      oscillator.type = kind === "correct" || index % 2 === 0 ? "sine" : "triangle";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); voices.current = voices.current.filter((v) => v !== oscillator); };
      voices.current.push(oscillator);
      oscillator.start(start); oscillator.stop(start + duration + 0.03);
    });
  }, [stop]);
  const toggle = useCallback(() => {
    if (!mutedRef.current && context.current?.state === "running") {
      mutedRef.current = true; setMuted(true); setError(""); stop();
    } else {
      mutedRef.current = false; setMuted(false);
      void unlock(); void play("test");
    }
  }, [stop, unlock, play]);
  useEffect(() => () => {
    stop();
    if (context.current) { context.current.onstatechange = null; void context.current.close().catch(() => {}); }
    context.current = null; resuming.current = null;
  }, [stop]);
  return { muted, enabled: ready && !muted, error, toggle, unlock, play, stop };
}
