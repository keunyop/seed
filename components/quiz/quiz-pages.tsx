"use client";

import { useEffect, useRef, useState } from "react";

// Measure at the actual projected font size. Long passages are paged, never
// clipped, shortened or shrunk to illegible text. Whitespace is preserved.
export function QuizPages({ text, language }: { text: string; language: "ko" | "en" }) {
  const viewport = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLParagraphElement>(null);
  const [pages, setPages] = useState([text]);
  const [page, setPage] = useState(0);
  useEffect(() => {
    let frame = 0;
    let alive = true;
    const paginate = () => {
      const box = viewport.current;
      const probe = measure.current;
      if (!box || !probe || box.clientHeight < 1 || box.clientWidth < 1) return;
      const result: string[] = [];
      let offset = 0;
      while (offset < text.length) {
        let low = 1; let high = text.length - offset; let fit = 1;
        while (low <= high) {
          const length = Math.floor((low + high) / 2);
          probe.textContent = text.slice(offset, offset + length);
          if (probe.scrollHeight <= box.clientHeight && probe.scrollWidth <= box.clientWidth) { fit = length; low = length + 1; }
          else high = length - 1;
        }
        // Prefer word/line boundaries without dropping any original characters.
        if (offset + fit < text.length) {
          const part = text.slice(offset, offset + fit);
          const boundary = Math.max(part.lastIndexOf(" "), part.lastIndexOf("\n"));
          if (boundary > fit * 0.65) fit = boundary + 1;
          const last = text.charCodeAt(offset + fit - 1);
          if (last >= 0xd800 && last <= 0xdbff && fit > 1) fit--;
        }
        result.push(text.slice(offset, offset + fit)); offset += fit;
      }
      probe.textContent = "";
      setPages(result.length ? result : [""]);
      setPage(0);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paginate); };
    const observer = new ResizeObserver(schedule);
    if (viewport.current) observer.observe(viewport.current);
    schedule();
    void document.fonts.ready.then(() => { if (alive) schedule(); });
    return () => { alive = false; observer.disconnect(); cancelAnimationFrame(frame); };
  }, [text]);
  const index = Math.min(page, pages.length - 1);
  return <section className="qt-pages" lang={language} aria-label={language === "ko" ? "한국어 해설" : "English explanation"}>
    <div className="qt-page-viewport" ref={viewport}>
      <p className="qt-page-text" aria-live="polite">{pages[index]}</p>
      <p className="qt-page-text qt-page-measure" ref={measure} aria-hidden="true" />
    </div>
    <nav className="qt-page-nav" aria-label={language === "ko" ? "한국어 해설 페이지" : "English explanation pages"}>
      <button className="qt-secondary" disabled={index === 0} onClick={() => setPage(index - 1)} aria-label="이전 해설 페이지">←</button>
      <span>{index + 1} / {pages.length}</span>
      <button className="qt-secondary" disabled={index === pages.length - 1} onClick={() => setPage(index + 1)} aria-label="다음 해설 페이지">→</button>
    </nav>
  </section>;
}
