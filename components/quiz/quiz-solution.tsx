"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { QuizView } from "@/lib/quiz/schema";
import { QuizPages } from "./quiz-pages";

export function QuizSolution({ view, onClose, onNext, busy, returnFocusRef }: { view: QuizView; onClose: () => void; onNext: () => void; busy: boolean; returnFocusRef: RefObject<HTMLButtonElement | null> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [language, setLanguage] = useState<"both" | "ko" | "en">("both");
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    const returnTarget = returnFocusRef.current;
    element?.showModal();
    return () => {
      element?.close();
      if (returnTarget?.isConnected) returnTarget.focus();
      else if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [returnFocusRef]);
  if (!view.solution) return null;
  const answer = view.solution.answer - 1;
  return <dialog className="qt-solution" ref={dialog} aria-labelledby="qt-solution-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
    <header><h2 id="qt-solution-title">정답 {"①②③"[answer]} <small>{view.position}/4</small></h2><button className="qt-secondary" onClick={onClose}>문제 보기</button></header>
    <div className="qt-answer"><strong>{view.question?.ko.options[answer]}</strong><span lang="en">{view.question?.en.options[answer]}</span></div>
    <div className="qt-language">{(["both", "ko", "en"] as const).map((lang) => <button key={lang} className="qt-secondary" aria-pressed={language === lang} onClick={() => setLanguage(lang)}>{lang === "both" ? "한·영" : lang === "ko" ? "한국어" : "English"}</button>)}</div>
    <div className={`qt-explanation qt-scripture ${language === "both" ? "qt-bilingual" : ""}`}>
      {language !== "en" ? <QuizPages key="ko" language="ko" text={view.solution.ko} /> : null}
      {language !== "ko" ? <QuizPages key="en" language="en" text={view.solution.en} /> : null}
    </div>
    <footer><button disabled={busy} onClick={onNext}>{view.position === 4 ? "마치기" : "다음 문제"}</button></footer>
  </dialog>;
}
