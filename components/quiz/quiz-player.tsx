"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { QuizDraw } from "./quiz-draw";
import { QuizCelebration } from "./quiz-celebration";
import { QuizSolution } from "./quiz-solution";
import { useQuizAudio } from "@/lib/quiz/audio";
import { useQuizRequest } from "@/lib/quiz/client";
import type { QuizCommand, QuizView } from "@/lib/quiz/schema";
import "./quiz.css";

export function QuizPlayer({ date }: { date: string }) {
  const quizRequest = useQuizRequest();
  const sound = useQuizAudio();
  const playSound = sound.play;
  const stopSound = sound.stop;
  const [view, setView] = useState<QuizView | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [animation, setAnimation] = useState<QuizView | null>(null);
  const [scripture, setScripture] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const lock = useRef(false);
  const currentRevision = useRef(-1);
  const seenDraws = useRef(new Set<string>());
  const stageRef = useRef<HTMLDivElement>(null);
  const solutionButton = useRef<HTMLButtonElement>(null);
  const done = useCallback(() => setAnimation(null), []);

  const accept = useCallback((incoming: QuizView | null, animate: boolean) => {
    setLoaded(true);
    if (!incoming || incoming.revision < currentRevision.current) return false;
    currentRevision.current = incoming.revision;
    setView(incoming);
    if (incoming.stage === "draft") {
      setAnimation(null); setCelebrate(false); setScripture(false); stopSound();
    }
    if (incoming.draw && !seenDraws.current.has(incoming.draw.id)) {
      seenDraws.current.add(incoming.draw.id);
      if (animate && incoming.stage === "presenter") {
        setAnimation(incoming);
        playSound(incoming.draw.effect, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      }
    }
    return true;
  }, [playSound, stopSound]);

  const refresh = useCallback(async () => {
    try { accept(await quizRequest<QuizView | null>(`/api/quiz?date=${date}&mode=play`), false); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "연결을 확인하고 다시 시도해 주세요."); }
  }, [accept, date, quizRequest]);

  useEffect(() => {
    const initial = window.setTimeout(() => { void refresh(); }, 0);
    const interval = window.setInterval(() => { if (!lock.current && document.visibilityState === "visible") void refresh(); }, 3000);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => { clearTimeout(initial); clearInterval(interval); window.removeEventListener("online", refresh); window.removeEventListener("focus", refresh); };
  }, [refresh]);

  useEffect(() => {
    if (!celebrate) return;
    const timer = window.setTimeout(() => { setCelebrate(false); setScripture(true); }, 2200);
    return () => clearTimeout(timer);
  }, [celebrate]);

  async function act(action: QuizCommand["action"], choice?: number) {
    if (!view || lock.current || animation) return;
    sound.unlock(); sound.stop();
    lock.current = true; setBusy(true); setError(""); setCelebrate(false);
    try {
      const incoming = await quizRequest<QuizView & { conflict?: boolean }>("/api/quiz", { method: "POST", body: JSON.stringify({ date, revision: view.revision, action, choice }) });
      if (!accept(incoming, !incoming.conflict)) return;
      if (incoming.conflict) setError("다른 화면에서 진행되어 최신 상태를 불러왔습니다.");
      if (action === "answer" && incoming.correct && !incoming.conflict) { setCelebrate(true); sound.play("correct"); }
      setScripture(action === "reveal" && !incoming.conflict);
    } catch (e) { setError(e instanceof Error ? e.message : "연결이 끊겼습니다. 다시 연결하면 이어서 진행합니다."); }
    finally { lock.current = false; setBusy(false); }
  }

  const disabled = busy || !!animation || celebrate;
  const revealed = view?.stage === "revealed";
  async function fullscreen() {
    try {
      if (!stageRef.current?.requestFullscreen) throw new Error("UNSUPPORTED");
      await stageRef.current.requestFullscreen();
    } catch { setError("이 기기는 전체화면을 지원하지 않습니다. 브라우저 전체화면을 사용해 주세요."); }
  }
  return <div className="qt-stage" ref={stageRef}>
    <header className="qt-toolbar"><Link href="/quiz">← 편집</Link><span>{date}</span>
      <button aria-pressed={sound.enabled} onClick={sound.toggle}>{sound.enabled ? "소리 끄기" : "소리 켜기"}</button>
      <button onClick={() => void fullscreen()}>전체화면</button>
    </header>
    {sound.error ? <p className="qt-error" role="alert">{sound.error}</p> : null}
    {error ? <div role="alert" className="qt-error">{error}<button onClick={() => void refresh()}>현재 상태 다시 불러오기</button></div> : null}
    {!loaded ? (!error && <p className="qt-center" role="status">퀴즈를 불러오고 있어요…</p>) : !view ? <div className="qt-center"><h1>저장된 퀴즈가 없어요.</h1><Link href="/quiz">교사 화면에서 네 문제 등록하기</Link></div> : <>
      <div className="qt-meta"><strong>{view.position}/4</strong><span>{view.position % 2 ? "저학년 · Grades 1–3" : "고학년 · Grades 4–6"}</span></div>
      {view.stage === "draft" ? <div className="qt-center"><h1>QT 퀴즈</h1><button disabled={disabled} onClick={() => void act("start")}>시작</button></div> : null}
      {view.stage === "finished" ? <div className="qt-center"><p>🌱</p><h1>오늘도 말씀과 함께 자랐어요!</h1><p>Thank you for learning together!</p><Link href="/quiz">교사 화면으로 돌아가기</Link></div> : null}
      {view.question ? <>
        <div className="qt-play-body">
          <section className="qt-question"><h1>{view.question.ko.question}</h1><p lang="en">{view.question.en.question}</p></section>
          {view.presenter && view.stage !== "exhausted" ? <div className="qt-presenter" aria-live="polite"><strong>{animation ? "…" : view.presenter.name}</strong></div> : null}
          <div className="qt-options">{view.question.ko.options.map((text, index) => {
            const isAnswer = revealed && view.solution?.answer === index + 1;
            return <button key={index} disabled={disabled || view.stage !== "presenter"} className={isAnswer ? "qt-option qt-correct" : "qt-option"} onClick={() => void act("answer", index + 1)}>
              <span className="sr-only">보기 {index + 1}: </span>
              <span aria-hidden="true" className="qt-option-number">{isAnswer ? "✓" : "①②③"[index]}</span>
              <span><strong>{isAnswer && <><span className="sr-only">정답 </span>{"①②③"[index]} </>}{text}</strong><span lang="en">{view.question?.en.options[index]}</span></span>
            </button>;
          })}</div>
          {view.stage === "wrong" ? <p className="qt-feedback" role="status">좋은 도전이었어요! · Good try!</p> : null}
          {view.stage === "exhausted" ? <p className="qt-feedback">참여 가능한 친구가 없어요.</p> : null}
        </div>
        <footer className="qt-actions">
          {view.stage === "ready" ? <button disabled={disabled} onClick={() => void act("draw")}>발표자 뽑기</button> : null}
          {view.stage === "presenter" ? <button className="qt-secondary" disabled={disabled} onClick={() => void act("absent")}>안 왔어요 · 다시 뽑기</button> : null}
          {view.stage === "wrong" ? <button disabled={disabled} onClick={() => void act("draw")}>다른 친구 뽑기</button> : null}
          {view.stage === "exhausted" ? <><button className="qt-secondary" disabled={disabled} onClick={() => void act("draw")}>후보 다시 확인</button><button disabled={disabled} onClick={() => void act("reveal")}>해설 보고 넘기기</button></> : null}
          {revealed ? <><button ref={solutionButton} className="qt-secondary" disabled={disabled} onClick={() => setScripture(true)}>말씀 보기</button><button disabled={disabled} onClick={() => void act(view.position === 4 ? "finish" : "next")}>{view.position === 4 ? "마치기" : "다음 문제"}</button></> : null}
          {busy ? <span role="status">저장 중…</span> : null}
        </footer>
      </> : null}
    </>}
    {animation?.draw && animation.presenter ? <QuizDraw effect={animation.draw.effect} name={animation.presenter.name} onDone={done} /> : null}
    {celebrate ? <QuizCelebration /> : null}
    {scripture && view?.solution ? <QuizSolution view={view} busy={busy} returnFocusRef={solutionButton} onClose={() => setScripture(false)} onNext={() => void act(view.position === 4 ? "finish" : "next")} /> : null}
  </div>;
}
