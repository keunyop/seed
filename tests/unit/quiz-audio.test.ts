import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useQuizAudio } from "@/lib/quiz/audio";

function suspendedAudio() {
  let resume!: () => void;
  const starts = vi.fn();
  const parameter = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
  const ctx = {
    state: "suspended", currentTime: 0, destination: {}, onstatechange: null as (() => void) | null,
    resume: vi.fn(() => new Promise<void>((resolve) => { resume = () => { ctx.state = "running"; ctx.onstatechange?.(); resolve(); }; })),
    close: vi.fn(async () => {}),
    createGain: () => ({ gain: parameter, connect: vi.fn(), disconnect: vi.fn() }),
    createOscillator: () => ({ frequency: parameter, connect: vi.fn(), disconnect: vi.fn(), start: starts, stop: vi.fn() }),
  };
  vi.stubGlobal("AudioContext", function () { return ctx; });
  return { ctx, starts, resume: () => resume() };
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("quiz sound readiness", () => {
  it("keeps a requested draw sound until delayed resume finishes", async () => {
    const audio = suspendedAudio();
    const { result } = renderHook(useQuizAudio);
    act(() => { void result.current.unlock(); void result.current.play("star"); });
    expect(audio.starts).not.toHaveBeenCalled();
    await act(async () => { audio.resume(); await Promise.resolve(); });
    expect(audio.starts.mock.calls.length).toBeGreaterThan(30);
    expect(result.current.enabled).toBe(true);
  });

  it("cancels a queued effect when stopped before resume", async () => {
    const audio = suspendedAudio();
    const { result } = renderHook(useQuizAudio);
    act(() => { void result.current.unlock(); void result.current.play("star"); result.current.stop(); });
    await act(async () => { audio.resume(); });
    expect(audio.starts).not.toHaveBeenCalled();
  });

  it("plays confirmation on enable and mutes subsequent effects", async () => {
    const audio = suspendedAudio();
    const { result } = renderHook(useQuizAudio);
    act(() => result.current.toggle());
    expect(result.current.enabled).toBe(false);
    await act(async () => { audio.resume(); });
    expect(audio.starts).toHaveBeenCalledTimes(2);
    expect(result.current.enabled).toBe(true);
    act(() => result.current.toggle());
    await act(async () => { await result.current.play("correct"); });
    expect(result.current.enabled).toBe(false);
    expect(audio.starts).toHaveBeenCalledTimes(2);
  });

  it("reports a rejected resume without claiming sound is on", async () => {
    const audio = suspendedAudio();
    audio.ctx.resume.mockRejectedValue(new Error("blocked"));
    const { result } = renderHook(useQuizAudio);
    await act(async () => { result.current.toggle(); });
    expect(result.current.enabled).toBe(false);
    expect(result.current.error).toContain("소리를 시작하지 못했어요");
    expect(audio.starts).not.toHaveBeenCalled();
  });

  it("reports unsupported browsers and accepts the legacy constructor", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const unsupported = renderHook(useQuizAudio);
    await act(async () => { unsupported.result.current.toggle(); });
    expect(unsupported.result.current.enabled).toBe(false);
    expect(unsupported.result.current.error).toContain("지원하지 않아요");
    unsupported.unmount();
    const audio = suspendedAudio();
    vi.stubGlobal("webkitAudioContext", window.AudioContext);
    vi.stubGlobal("AudioContext", undefined);
    const legacy = renderHook(useQuizAudio);
    act(() => legacy.result.current.toggle());
    await act(async () => { audio.resume(); });
    expect(audio.starts).toHaveBeenCalledTimes(2);
    expect(legacy.result.current.enabled).toBe(true);
  });
});
