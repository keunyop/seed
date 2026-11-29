import type { CSSProperties } from "react";

export function QuizCelebration() {
  return <div className="qt-celebrate" role="status" aria-label="정답!" data-testid="quiz-celebration">
    <div className="qt-confetti" aria-hidden="true">{Array.from({ length: 72 }, (_, i) => <i key={i} style={{
      "--x": `${(i * 37) % 101}%`, "--drift": `${((i * 53) % 301) - 150}px`,
      "--delay": `${(i % 9) * 0.045}s`, "--spin": `${360 + (i % 5) * 180}deg`,
      backgroundColor: ["#58cc02", "#1cb0f6", "#ffbf37", "#ef77b4", "#9a7bf7"][i % 5],
    } as CSSProperties} />)}</div>
    <strong>정답! <span>Wonderful!</span></strong>
  </div>;
}
