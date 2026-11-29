"use client";

import { useEffect } from "react";
import type { QuizEffect } from "@/lib/quiz/schema";

function Sheep() {
  return <svg viewBox="0 0 160 130" aria-hidden="true"><path d="M48 91v25M103 91v25" stroke="#374151" strokeWidth="13" strokeLinecap="round" /><path d="M30 61C12 30 48 20 61 31 72 10 101 15 108 34 140 27 149 62 131 78 140 106 96 112 82 96 54 112 20 98 30 61" fill="#fff" stroke="#cbd5e1" strokeWidth="4" /><ellipse cx="116" cy="67" rx="27" ry="32" fill="#475569"/><circle cx="111" cy="61" r="4" fill="#fff"/><circle cx="128" cy="61" r="4" fill="#fff"/><path d="M111 78q9 8 17 0" fill="none" stroke="#fff" strokeWidth="3"/></svg>;
}

export function QuizDraw({ effect, name, onDone }: { effect: QuizEffect; name: string; onDone: () => void }) {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(onDone, reduced ? 250 : 2700);
    return () => window.clearTimeout(timer);
  }, [onDone]);
  return <div className={`qt-draw qt-draw-${effect}`} data-testid="quiz-draw" data-effect={effect} aria-label="발표자를 공개하고 있어요">
    {effect === "star" ? <div className="qt-night" aria-hidden="true"><span className="qt-stars">✦ · ✧ · ✦ · ✧ · ✦</span><div className="qt-comet">✦</div><div className="qt-star-open">✶</div></div> : null}
    {effect === "sheep" ? <div className="qt-meadow" aria-hidden="true"><div className="qt-flock"><Sheep /><Sheep /><Sheep /></div><div className="qt-chosen-sheep"><Sheep /></div></div> : null}
    {effect === "treasure" ? <div className="qt-chest" aria-hidden="true"><div className="qt-treasure-rays">✧ ✦ ✧</div><div className="qt-chest-lid"/><div className="qt-chest-box"><span>✦</span></div></div> : null}
    {effect === "balloon" ? <div className="qt-balloon" aria-hidden="true"><div className="qt-balloon-top"/><div className="qt-string"/><div className="qt-gift"><span className="qt-ribbon">🎀</span></div></div> : null}
    {effect === "rocket" ? <div className="qt-rocket-scene" aria-hidden="true"><span className="qt-orbit">◯</span><span className="qt-rocket">🚀</span><span className="qt-planet">🪐</span></div> : null}
    {effect === "flower" ? <div className="qt-flower" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <span key={i} style={{ rotate: `${i * 45}deg` }} />)}<b>●</b></div> : null}
    {effect === "wave" ? <div className="qt-ocean" aria-hidden="true"><div className="qt-wave-back"/><div className="qt-wave-front"/><span className="qt-boat">⛵</span></div> : null}
    {effect === "rainbow" ? <div className="qt-rainbow-scene" aria-hidden="true"><div className="qt-rainbow"/><span className="qt-cloud qt-cloud-left">☁</span><span className="qt-cloud qt-cloud-right">☁</span></div> : null}
    <div className="qt-name-card"><strong>{name}</strong></div>
  </div>;
}
