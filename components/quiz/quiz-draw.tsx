"use client";

import { useEffect } from "react";
import type { QuizEffect } from "@/lib/quiz/schema";
import "./quiz-extra-effects.css";

function Sheep() {
  return <svg viewBox="0 0 160 130" aria-hidden="true"><path d="M48 91v25M103 91v25" stroke="#374151" strokeWidth="13" strokeLinecap="round" /><path d="M30 61C12 30 48 20 61 31 72 10 101 15 108 34 140 27 149 62 131 78 140 106 96 112 82 96 54 112 20 98 30 61" fill="#fff" stroke="#cbd5e1" strokeWidth="4" /><ellipse cx="116" cy="67" rx="27" ry="32" fill="#475569"/><circle cx="111" cy="61" r="4" fill="#fff"/><circle cx="128" cy="61" r="4" fill="#fff"/><path d="M111 78q9 8 17 0" fill="none" stroke="#fff" strokeWidth="3"/></svg>;
}

function Friends() {
  return <svg className="qt-friends" viewBox="0 0 600 230" aria-hidden="true">
    <g className="qt-friend qt-friend-1"><ellipse cx="100" cy="191" rx="64" ry="13" fill="#b6c9dd"/><rect x="51" y="96" width="99" height="97" rx="42" fill="#73cd73"/><path d="m65 86-10-25 25 7 14-25 12 24 30-3-13 22" fill="#409757"/><ellipse cx="102" cy="98" rx="63" ry="54" fill="#73cd73"/><ellipse cx="107" cy="113" rx="41" ry="26" fill="#d9f6a9"/><circle cx="82" cy="89" r="7" fill="#234139"/><circle cx="123" cy="89" r="7" fill="#234139"/><path d="M92 113q12 15 26-1" fill="none" stroke="#234139" strokeWidth="5" strokeLinecap="round"/><path d="m54 137-26-21m120 18 23-25" stroke="#73cd73" strokeWidth="19" strokeLinecap="round"/></g>
    <g className="qt-friend qt-friend-2"><ellipse cx="300" cy="191" rx="64" ry="13" fill="#b6c9dd"/><rect x="255" y="112" width="90" height="80" rx="36" fill="#fff"/><circle cx="256" cy="57" r="24" fill="#354052"/><circle cx="344" cy="57" r="24" fill="#354052"/><ellipse cx="300" cy="94" rx="65" ry="57" fill="#fff"/><ellipse cx="276" cy="88" rx="17" ry="22" fill="#354052" transform="rotate(20 276 88)"/><ellipse cx="324" cy="88" rx="17" ry="22" fill="#354052" transform="rotate(-20 324 88)"/><circle cx="280" cy="86" r="6" fill="#fff"/><circle cx="320" cy="86" r="6" fill="#fff"/><path d="m292 106 8 9 8-9m-23 16q15 14 30 0" fill="none" stroke="#354052" strokeWidth="5" strokeLinecap="round"/><path d="m254 142-24-16m116 13 22-24" stroke="#354052" strokeWidth="18" strokeLinecap="round"/></g>
    <g className="qt-friend qt-friend-3"><ellipse cx="500" cy="191" rx="64" ry="13" fill="#b6c9dd"/><rect x="458" y="115" width="84" height="76" rx="20" fill="#a597ee"/><path d="M500 48V28" stroke="#7063ba" strokeWidth="9"/><circle cx="500" cy="22" r="12" fill="#ffc700"/><rect x="440" y="45" width="120" height="95" rx="28" fill="#a597ee"/><rect x="454" y="61" width="92" height="61" rx="18" fill="#253b55"/><path d="m468 83 8-7 8 7m32 0 8-7 8 7m-43 17q12 11 24 0" fill="none" stroke="#b4f4ec" strokeWidth="5" strokeLinecap="round"/><circle cx="500" cy="160" r="12" fill="#ffc700"/><path d="m456 145-23-25m112 25 22-27" stroke="#a597ee" strokeWidth="17" strokeLinecap="round"/></g>
  </svg>;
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
    {effect === "spinner" ? <div className="qt-spinner-scene" aria-hidden="true"><span className="qt-pointer">▼</span><div className="qt-spinner-wheel">{["★", "♥", "✦", "●", "♥", "✦"].map((s,i) => <b key={i} style={{ transform: `rotate(${i * 60}deg) translateY(-12vmin)` }}>{s}</b>)}<i>🌱</i></div></div> : null}
    {effect === "dice" ? <div className="qt-dice-scene" aria-hidden="true">{[0,1].map(n => <div className={`qt-die qt-die-${n}`} key={n}>{Array.from({length:9},(_,i) => <i key={i} style={{opacity:(n ? [0,2,4,6,8] : [0,2,3,5,6,8]).includes(i) ? 1 : 0}} />)}</div>)}</div> : null}
    {effect === "coin" ? <div className="qt-coin-scene" aria-hidden="true"><span className="qt-coin-shadow"/><div className="qt-coin"><span>★</span><i>🌱</i></div></div> : null}
    {effect === "slots" ? <div className="qt-slot-machine" aria-hidden="true"><div className="qt-slot-sign">★ SEED ★</div><div className="qt-reels">{[0,1,2].map(n => <div className="qt-reel" key={n}><div style={{animationDelay:`${n * .13}s`}}>{["🌱","⭐","🐼","🎁","🌱","⭐","🐼","🌱"].map((s,i) => <span key={i}>{s}</span>)}</div></div>)}</div><span className="qt-slot-lever"/></div> : null}
    {effect === "yut" ? <div className="qt-yut-board" aria-hidden="true"><div className="qt-yut-ring"/>{[0,1,2,3].map(n => <div className="qt-yut-stick" style={{left:`${15 + n * 20}%`,animationDelay:`${n * .08}s`,rotate:`${(n-1.5)*12}deg`}} key={n}><i>×</i><i>×</i><i>×</i></div>)}<strong>윷!</strong></div> : null}
    {effect === "friends" ? <Friends /> : null}
    <div className="qt-name-card"><strong>{name}</strong></div>
  </div>;
}
