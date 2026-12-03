"use client";

import { useMemo, useState } from "react";
import { Baby, Plus, Search } from "lucide-react";
import { LongAbsenceNotice } from "@/components/domain/long-absence-notice";
import { ChildAvatar } from "@/components/domain/child-avatar";
import { BottomNavigation } from "@/components/layout/bottom-navigation";
import { ChildDetailModal } from "@/components/domain/child-detail-modal";
import { useFamilyOpenStore } from "@/components/domain/use-family-open-store";
import { PressableButton } from "@/components/ui/pressable-button";
import { formatChildBirthDate, getClassLabel, sortChildrenForRoster } from "@/lib/family/stats";
import type { ChildrenSortMode } from "@/lib/family/stats";
import type { ChildGender, FamilyChild } from "@/lib/family/types";

function getGenderLabel(gender?: ChildGender) {
  if (gender === "male") {
    return "남";
  }

  if (gender === "female") {
    return "여";
  }

  return "미입력";
}

function getParentNamesLabel(child: FamilyChild) {
  const parentNames = (child.parents ?? [])
    .map((parent) => parent.name.trim())
    .filter((name) => name.length > 0);

  if (parentNames.length === 0) {
    return "미입력";
  }

  return parentNames.join(", ");
}

export function ChildrenClient() {
  const { store, isReady, ministryGroup, addChild, updateChild, deleteChild, saveChildPhoto, setChildLongAbsence, setChildInactive } = useFamilyOpenStore();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const selectedChild = store.children.find((child) => child.id === selectedChildId) ?? null;
  const [onlyLongAbsent, setOnlyLongAbsent] = useState(false);
  const [filterClassId, setFilterClassId] = useState("all");
  const [nameFilter, setNameFilter] = useState("");
  const [sortMode, setSortMode] = useState<ChildrenSortMode>("name");
  const normalizedNameFilter = nameFilter.trim().toLocaleLowerCase("ko-KR");
  const activeChildren = useMemo(() => store.children.filter((child) => child.isActive), [store.children]);
  const filteredChildren = useMemo(
    () => {
      const filtered = activeChildren.filter((child) => {
        const matchesClass = filterClassId === "all" || child.classId === filterClassId;
        const matchesName = !normalizedNameFilter || child.name.toLocaleLowerCase("ko-KR").includes(normalizedNameFilter);
        const matchesLongAbsence = ministryGroup !== "elementary" || !onlyLongAbsent || child.isLongTermAbsent;
        return matchesClass && matchesName && matchesLongAbsence;
      });

      const sorted = sortChildrenForRoster(filtered, store.classes, sortMode);
      return ministryGroup === "elementary"
        ? sorted.sort((first, second) => Number(Boolean(first.isInactive)) - Number(Boolean(second.isInactive)))
        : sorted;
    },
    [activeChildren, filterClassId, ministryGroup, normalizedNameFilter, onlyLongAbsent, sortMode, store.classes],
  );

  return (
    <main className="min-h-dvh bg-white pb-[calc(88px+var(--safe-bottom))]">
      <div className="mx-auto w-full max-w-[920px] px-4 py-5 sm:px-6">
        <header className="rounded-[12px] border-2 border-cloud-gray p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-heading-ko text-3xl font-bold text-almost-black">아이들</h1>
            </div>
          </div>
          <div className="mt-4">
            <PressableButton className="w-full sm:w-auto" disabled={!isReady} onClick={() => setIsAddOpen(true)}>
              <Plus aria-hidden="true" className="h-5 w-5" />
              아이 추가
            </PressableButton>
          </div>
        </header>
        <LongAbsenceNotice />

        <section className="mt-4 rounded-[12px] border-2 border-cloud-gray p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-extrabold text-charcoal">반 필터</span>
              <select
                className="mt-2 min-h-12 w-full rounded-[12px] border-2 border-cloud-gray px-3 text-base font-bold text-almost-black"
                onChange={(event) => setFilterClassId(event.target.value)}
                value={filterClassId}
              >
                <option value="all">전체 반</option>
                {store.classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {getClassLabel(store, item.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-extrabold text-charcoal">이름 필터</span>
              <span className="mt-2 flex min-h-12 items-center gap-2 rounded-[12px] border-2 border-cloud-gray px-3 focus-within:border-sky-blue-text">
                <Search aria-hidden="true" className="h-4 w-4 text-sky-blue-text" />
                <input
                  className="min-h-10 w-full border-0 p-0 text-base font-bold text-almost-black outline-none"
                  onChange={(event) => setNameFilter(event.target.value)}
                  value={nameFilter}
                />
              </span>
            </label>
          </div>
          <div className="mt-3">
            <span className="text-sm font-extrabold text-charcoal">정렬</span>
            <div className="mt-2 grid grid-cols-2 gap-2 rounded-[12px] border-2 border-cloud-gray bg-[#f7f7f7] p-1">
              {[
                { id: "name", label: "가나다" },
                { id: "class", label: "반별" },
              ].map((item) => {
                const isActive = sortMode === item.id;
                return (
                  <button
                    aria-pressed={isActive}
                    className={`min-h-11 rounded-[10px] px-3 text-base font-extrabold transition ${
                      isActive ? "bg-white text-almost-black shadow-[0_2px_0_#e5e5e5]" : "text-graphite"
                    }`}
                    key={item.id}
                    onClick={() => setSortMode(item.id as ChildrenSortMode)}
                    type="button"
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-[12px] border-2 border-cloud-gray p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-almost-black">
              <Baby aria-hidden="true" className="h-5 w-5 text-sky-blue-text" />
              등록된 아이 {isReady ? `${filteredChildren.filter((child) => ministryGroup !== "elementary" || !child.isInactive).length}명` : ""}
            </h2>
            {ministryGroup === "elementary" ? (
              <label className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-extrabold text-charcoal">
                <input
                  checked={onlyLongAbsent}
                  className="h-5 w-5 accent-duo-green"
                  disabled={!isReady}
                  onChange={(event) => setOnlyLongAbsent(event.target.checked)}
                  type="checkbox"
                />
                장결
              </label>
            ) : null}
          </div>
          {!isReady ? (
            <div className="mt-4 rounded-[12px] border-2 border-cloud-gray p-4" role="status">
              <p className="font-bold text-graphite">아이 명단을 불러오는 중입니다.</p>
            </div>
          ) : filteredChildren.length === 0 ? (
            <div className="mt-4 rounded-[12px] bg-duo-green-light p-4">
              <p role="status" className="font-bold text-almost-black">{activeChildren.length ? "조건에 맞는 아이가 없습니다." : "등록된 아이가 없습니다."}</p>
              {activeChildren.length > 0 ? (
                <button type="button" className="min-h-11 font-bold text-sky-blue-text underline" onClick={() => {
                  setFilterClassId("all"); setNameFilter(""); setOnlyLongAbsent(false);
                }}>필터 초기화</button>
              ) : <button type="button" className="min-h-11 font-bold text-sky-blue-text underline" onClick={() => setIsAddOpen(true)}>첫 아이 추가</button>}
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {filteredChildren.map((child) => {
                const childClass = store.classes.find((item) => item.id === child.classId);
                return (
                  <button
                    className="flex gap-3 rounded-[12px] border-2 border-cloud-gray p-4 text-left transition hover:border-duo-green focus-visible:border-sky-blue"
                    key={child.id}
                    onClick={() => setSelectedChildId(child.id)}
                    type="button"
                  >
                    <ChildAvatar gender={child.gender} name={child.name} photoDataUrl={child.photoDataUrl} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-almost-black">{child.name}</h3>
                        {ministryGroup === "elementary" && child.isInactive ? (
                          <span className="rounded-full bg-cloud-gray/60 px-2 py-1 text-xs font-extrabold text-charcoal">
                            비활동
                          </span>
                        ) : null}
                        {ministryGroup === "elementary" && child.isLongTermAbsent ? (
                          <span aria-label="장기결석" className="rounded-full bg-sky-blue/10 px-2 py-1 text-xs font-extrabold text-sky-blue-text">
                            장결
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm font-bold text-graphite">
                        {childClass?.name ?? "반 미지정"} · {formatChildBirthDate(child)} · {getGenderLabel(child.gender)}
                      </p>
                      <p className="mt-1 text-sm font-medium text-graphite">{getParentNamesLabel(child)}</p>
                      {child.notes ? <p className="mt-2 text-sm font-bold text-charcoal">{child.notes}</p> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {isAddOpen ? (
        <ChildDetailModal
          classes={store.classes}
          isReady={isReady}
          onClose={() => setIsAddOpen(false)}
          onSubmit={addChild}
          submitLabel="아이 저장"
          title="아이 추가"
        />
      ) : null}

      {selectedChild ? (
        <ChildDetailModal
          child={selectedChild}
          classes={store.classes}
          isReady={isReady}
          onClose={() => setSelectedChildId(null)}
          onDelete={() => deleteChild(selectedChild.id)}
          onPhotoAutoSave={(photoDataUrl) => saveChildPhoto(selectedChild.id, photoDataUrl)}
          onLongAbsenceChange={ministryGroup === "elementary" ? (checked) => setChildLongAbsence(selectedChild.id, checked) : undefined}
          onInactiveChange={ministryGroup === "elementary" ? (checked) => setChildInactive(selectedChild.id, checked) : undefined}
          onSubmit={(input) => updateChild({ ...input, id: selectedChild.id })}
          submitLabel="수정 저장"
          title={`${selectedChild.name} 상세정보`}
        />
      ) : null}

      <BottomNavigation active="children" />
    </main>
  );
}
