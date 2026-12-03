"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuizRequest } from "@/lib/quiz/client";
import type { QuizRoster } from "@/lib/quiz/schema";

const reasons = { previous_winner: "지난주 정답자", winner: "이번 예배 정답자", absent: "이번 예배 결석" };

export function QuizParticipants({ date, onClose, onSaved }: { date: string; onClose: () => void; onSaved: (revision: number) => void }) {
  const request = useQuizRequest();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [roster, setRoster] = useState<QuizRoster | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const reload = useCallback(async (signal?: AbortSignal) => {
    setError(""); setBusy(true);
    try {
      const data = await request<QuizRoster>(`/api/quiz?date=${date}&mode=participants`, { signal });
      if (!signal?.aborted) { setRoster(data); setSelected(new Set(data.children.filter(c => c.selected).map(c => c.id))); }
    } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : "명단을 불러오지 못했어요."); }
    finally { if (!signal?.aborted) setBusy(false); }
  }, [date, request]);
  useEffect(() => {
    const controller = new AbortController();
    dialog.current?.showModal();
    const timer = setTimeout(() => void reload(controller.signal), 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [reload]);
  const editable = roster?.stage === "draft";
  async function proceed() {
    if (!roster || lock.current || busy) return;
    lock.current = true; setBusy(true); setError("");
    try {
      if (editable) {
        const saved = await request<QuizRoster>("/api/quiz", { method: "POST", body: JSON.stringify({ date, revision: roster.revision, action: "participants", ids: [...selected] }) });
        onSaved(saved.revision);
      }
      router.push(`/quiz/play?date=${date}`);
    } catch (e) { setError(e instanceof Error ? e.message : "명단을 저장하지 못했어요."); setBusy(false); lock.current = false; }
  }
  return <dialog ref={dialog} className="qa-roster" aria-labelledby="roster-title" onCancel={e => { if (lock.current) e.preventDefault(); else onClose(); }} onClose={onClose}>
    <header><div><span className="qa-eyebrow">{date}</span><h2 id="roster-title">참여 아이들</h2></div><button disabled={busy && !!roster} aria-label="참여 명단 닫기" onClick={onClose}>✕</button></header>
    {roster && <div className="qa-roster-summary"><strong aria-live="polite">{selected.size}명 참여</strong><span>저학년 {roster.children.filter(c => c.grade <= 3 && selected.has(c.id)).length} · 고학년 {roster.children.filter(c => c.grade >= 4 && selected.has(c.id)).length}</span></div>}
    {roster ? <p className="qa-muted">{editable ? "결석한 친구는 체크를 해제해 주세요." : "확정된 참여 명단입니다."}</p> : null}
    {roster && <input className="qa-search" type="search" aria-label="참여 아이 검색" placeholder="이름 검색" value={search} onChange={e => setSearch(e.target.value)} />}
    {error ? <div role="alert" className="qa-error">{error}<button disabled={busy} onClick={() => void reload()}>명단 다시 불러오기</button></div> : null}
    {busy ? <p role="status">처리 중…</p> : null}
    {roster && <div className="qa-roster-list">{[0, 1].map(band => {
      const children = roster?.children.filter(c => (c.grade <= 3 ? 0 : 1) === band) ?? [];
      const visible = children.filter(c => c.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
      const available = visible.filter(c => !c.reason);
      const selectedCount = available.filter(c => selected.has(c.id)).length;
      const bulkLabel = search.trim() ? "검색 결과 전체" : "전체";
      return <section key={band}><div className="qa-band-title"><h3>{band ? "고학년 · 4–6학년" : "저학년 · 1–3학년"}</h3>
        <label><input type="checkbox" aria-label={`${band ? "고학년" : "저학년"} ${bulkLabel} 선택`} disabled={!editable || busy || !available.length}
          ref={input => { if (input) input.indeterminate = selectedCount > 0 && selectedCount < available.length; }}
          checked={available.length > 0 && selectedCount === available.length} onChange={e => {
            const checked = e.currentTarget.checked;
            setSelected(current => {
              const next = new Set(current);
              available.forEach(c => { if (checked) next.add(c.id); else next.delete(c.id); });
              return next;
            });
          }} />{bulkLabel}</label></div>
        {visible.map(c => <label className={`qa-child ${c.reason ? "qa-child-excluded" : ""}`} key={c.id}>
          <input type="checkbox" aria-label={`${c.name} ${c.grade}학년`} aria-describedby={c.reason ? `roster-reason-${c.id}` : undefined} checked={selected.has(c.id)} disabled={!editable || !!c.reason || busy} onChange={e => {
            const checked = e.currentTarget.checked;
            setSelected(current => { const next = new Set(current); if (checked) next.add(c.id); else next.delete(c.id); return next; });
          }} />
          <strong>{c.name}</strong><span>{c.grade}학년</span>{c.reason ? <small id={`roster-reason-${c.id}`}>{reasons[c.reason]}</small> : null}
        </label>)}
        {roster && !visible.length ? <p className="qa-muted">{children.length ? "검색 결과가 없어요." : "대상 아이가 없어요."}</p> : null}
      </section>;
    })}</div>}
    {roster && <footer>{selected.size === 0 ? <span role="status">선택된 아이가 없어요.</span> : <span>공식 출석부에는 반영되지 않습니다.</span>}<button className="qa-primary" disabled={busy || !!error} onClick={() => void proceed()}>{editable ? "참여 확정 · 상영하기" : "상영 이어가기"}</button></footer>}
  </dialog>;
}
