import type { ReactNode } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyFamilyOpenStore } from "@/lib/family/default-store";
import { MINISTRY_GROUP_STORAGE_KEY } from "@/lib/family/ministry-group";
import type { FamilyOpenStore } from "@/lib/family/types";
import { FamilyOpenStoreProvider, useFamilyOpenStore } from "@/components/domain/use-family-open-store";

const remote = vi.hoisted(() => ({
  loadFamilyOpenStoreFromSupabase: vi.fn(),
  loadChildLongAbsenceStatesFromSupabase: vi.fn(),
  setChildLongAbsenceInSupabase: vi.fn(),
  setChildInactiveInSupabase: vi.fn(),
  saveFamilyOpenStoreToSupabase: vi.fn(),
  saveAttendanceRecordToSupabase: vi.fn(),
  saveAttendanceRecordNoteToSupabase: vi.fn(),
  saveAttendanceSessionToSupabase: vi.fn(),
  saveAttendanceMemoToSupabase: vi.fn(),
  setAttendanceMemoAcknowledgementInSupabase: vi.fn(),
  saveChildPhotoToSupabase: vi.fn(),
}));

vi.mock("@/lib/family/supabase-store", () => remote);

function createStore(isLongTermAbsent = false): FamilyOpenStore {
  return {
    ...createEmptyFamilyOpenStore(),
    children: [{
      id: "child-1",
      name: "테스트 아이",
      classId: "",
      isActive: true,
      isLongTermAbsent,
      consecutiveAbsenceWeeks: isLongTermAbsent ? 8 : 0,
    }],
  };
}

function absenceResult(isLongTermAbsent: boolean) {
  return {
    ok: true as const,
    message: "" as const,
    states: [{
      child_id: "child-1",
      is_long_term_absent: isLongTermAbsent,
      consecutive_absence_weeks: isLongTermAbsent ? 8 : 0,
      as_of_date: "2026-09-09",
    }],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((fulfill) => { resolve = fulfill; });
  return { promise, resolve };
}

function wrapper({ children }: { children: ReactNode }) {
  return <FamilyOpenStoreProvider>{children}</FamilyOpenStoreProvider>;
}

beforeEach(() => {
  Object.values(remote).forEach((mock) => mock.mockReset());
  window.localStorage.setItem(MINISTRY_GROUP_STORAGE_KEY, "elementary");
  remote.loadFamilyOpenStoreFromSupabase.mockResolvedValue({ ok: true, store: createStore() });
  remote.loadChildLongAbsenceStatesFromSupabase.mockResolvedValue(absenceResult(false));
  remote.setChildLongAbsenceInSupabase.mockResolvedValue(absenceResult(false));
  for (const [name, mock] of Object.entries(remote)) {
    if (name.startsWith("save") || name === "setAttendanceMemoAcknowledgementInSupabase") {
      mock.mockResolvedValue({ ok: true, message: "" });
    }
  }
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("long absence store integration", () => {
  it("keeps writes blocked after the initial store and absence lookup fails", async () => {
    remote.loadFamilyOpenStoreFromSupabase.mockResolvedValue({
      ok: false,
      store: createEmptyFamilyOpenStore(),
      message: "장결 조회 실패",
    });
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.saveState).toBe("error"));
    expect(result.current.isReady).toBe(false);
    expect(result.current.longAbsenceError).not.toBe("");

    await act(async () => {
      expect(result.current.addChild({ name: "새 아이", classId: "" }).ok).toBe(false);
      expect(result.current.addClass({ name: "새 반", teacherId: "" }).ok).toBe(false);
      expect(result.current.addTeacher({ name: "새 교사", classId: "", birthMonth: 1, birthDay: 1 }).ok).toBe(false);
      expect((await result.current.saveAttendanceRecord("2026-09-06", "child-1", { status: "present", qtCompleted: false })).ok).toBe(false);
      expect((await result.current.setChildLongAbsence("child-1", true)).ok).toBe(false);
      expect((await result.current.setChildInactive("child-1", true)).ok).toBe(false);
    });
    expect(result.current.store).toEqual(createEmptyFamilyOpenStore());
    expect(remote.saveFamilyOpenStoreToSupabase).not.toHaveBeenCalled();
    expect(remote.saveAttendanceRecordToSupabase).not.toHaveBeenCalled();
    expect(remote.setChildLongAbsenceInSupabase).not.toHaveBeenCalled();
    expect(remote.setChildInactiveInSupabase).not.toHaveBeenCalled();
  });

  it("reloads the current server state when attendance overtakes a manual response", async () => {
    const manual = deferred<ReturnType<typeof absenceResult>>();
    remote.setChildLongAbsenceInSupabase.mockReturnValue(manual.promise);
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let manualSave!: Promise<{ ok: boolean; message: string }>;
    act(() => { manualSave = result.current.setChildLongAbsence("child-1", true); });
    await act(async () => {
      await result.current.saveAttendanceRecord("2026-09-06", "child-1", { status: "present", qtCompleted: false });
    });
    expect(result.current.store.children[0]?.isLongTermAbsent).toBe(false);

    await act(async () => {
      manual.resolve(absenceResult(true));
      await manualSave;
    });
    expect(remote.loadChildLongAbsenceStatesFromSupabase).toHaveBeenCalledTimes(2);
    expect(result.current.store.children[0]?.isLongTermAbsent).toBe(false);
    expect(result.current.store.attendanceByDate["2026-09-06"]?.records["child-1"]?.status).toBe("present");
  });

  it("returns a retryable failure if a superseded manual save cannot refresh its state", async () => {
    const manual = deferred<ReturnType<typeof absenceResult>>();
    remote.setChildLongAbsenceInSupabase.mockReturnValue(manual.promise);
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let manualSave!: Promise<{ ok: boolean; message: string }>;
    act(() => { manualSave = result.current.setChildLongAbsence("child-1", true); });
    await act(async () => { await result.current.refreshLongAbsence(); });
    remote.loadChildLongAbsenceStatesFromSupabase.mockResolvedValue({ ok: false, message: "장결 갱신 실패" });
    await act(async () => {
      manual.resolve(absenceResult(true));
      expect((await manualSave).ok).toBe(false);
    });
    expect(result.current.longAbsenceError).toBe("장결 갱신 실패");
  });

  it("ignores an older background response after a manual save", async () => {
    const background = deferred<ReturnType<typeof absenceResult>>();
    remote.loadFamilyOpenStoreFromSupabase.mockResolvedValue({ ok: true, store: createStore(true) });
    remote.loadChildLongAbsenceStatesFromSupabase.mockReturnValueOnce(background.promise);
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let refresh!: Promise<{ ok: boolean; message: string }>;
    act(() => { refresh = result.current.refreshLongAbsence(); });
    await act(async () => { await result.current.setChildLongAbsence("child-1", false); });
    await act(async () => {
      background.resolve(absenceResult(true));
      await refresh;
    });
    expect(result.current.store.children[0]?.isLongTermAbsent).toBe(false);
    expect(result.current.store.children[0]?.consecutiveAbsenceWeeks).toBe(0);
  });

  it("does not apply an elementary manual response after switching to AWANA", async () => {
    const manual = deferred<ReturnType<typeof absenceResult>>();
    remote.setChildLongAbsenceInSupabase.mockReturnValue(manual.promise);
    const awanaStore: FamilyOpenStore = {
      ...createEmptyFamilyOpenStore(),
      children: [{ id: "child-awana", name: "AWANA 아이", classId: "", isActive: true }],
    };
    remote.loadFamilyOpenStoreFromSupabase.mockImplementation(async (group) => ({
      ok: true,
      store: group === "awana" ? awanaStore : createStore(),
    }));
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let manualSave!: Promise<{ ok: boolean; message: string }>;
    act(() => { manualSave = result.current.setChildLongAbsence("child-1", true); });
    act(() => { result.current.setMinistryGroup("awana"); });
    await waitFor(() => expect(result.current.store.children[0]?.id).toBe("child-awana"));
    await act(async () => {
      manual.resolve(absenceResult(true));
      await manualSave;
    });
    expect(result.current.ministryGroup).toBe("awana");
    expect(result.current.store).toEqual(awanaStore);
    expect(remote.loadChildLongAbsenceStatesFromSupabase).not.toHaveBeenCalled();
  });

  it("preserves a missing registration date when an existing child is edited", async () => {
    remote.loadFamilyOpenStoreFromSupabase.mockResolvedValue({ ok: true, store: createStore(true) });
    remote.loadChildLongAbsenceStatesFromSupabase.mockResolvedValue(absenceResult(true));
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    await act(async () => {
      expect(result.current.updateChild({ id: "child-1", name: "변경한 이름", classId: "", registeredAt: "" }).ok).toBe(true);
    });
    expect(remote.saveFamilyOpenStoreToSupabase).toHaveBeenCalledWith(
      expect.objectContaining({ children: [expect.objectContaining({ id: "child-1", registeredAt: undefined })] }),
      "elementary",
    );
    expect(result.current.store.children[0]?.isLongTermAbsent).toBe(true);
    expect(result.current.store.children[0]?.registeredAt).toBeUndefined();
  });
});

describe("inactive child store integration", () => {
  it("updates only inactive state after success, preserving long absence and profile", async () => {
    remote.loadFamilyOpenStoreFromSupabase.mockResolvedValue({ ok: true, store: createStore(true) });
    remote.setChildInactiveInSupabase.mockResolvedValue({ ok: true, message: "", isInactive: true });
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));
    const before = result.current.store.children[0];
    await act(async () => { expect((await result.current.setChildInactive("child-1", true)).ok).toBe(true); });
    expect(result.current.store.children[0]).toEqual({ ...before, isInactive: true });
    expect(remote.setChildInactiveInSupabase).toHaveBeenCalledExactlyOnceWith("child-1", true, "elementary");
    expect(remote.saveFamilyOpenStoreToSupabase).not.toHaveBeenCalled();
    remote.setChildInactiveInSupabase.mockResolvedValue({ ok: true, message: "", isInactive: false });
    await act(async () => { await result.current.setChildInactive("child-1", false); });
    expect(result.current.store.children[0]).toEqual({ ...before, isInactive: false });
  });

  it("keeps the last saved state after failure and allows retry", async () => {
    remote.setChildInactiveInSupabase.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));
    await act(async () => { expect((await result.current.setChildInactive("child-1", true)).ok).toBe(false); });
    expect(result.current.store.children[0].isInactive).toBeUndefined();
    expect(result.current.saveState).toBe("error");
    remote.setChildInactiveInSupabase.mockResolvedValue({ ok: true, message: "", isInactive: true });
    await act(async () => { expect((await result.current.setChildInactive("child-1", true)).ok).toBe(true); });
    expect(result.current.store.children[0].isInactive).toBe(true);
  });
});

describe("inactive save concurrency", () => {
  it.each([true, false])("blocks a duplicate write until the pending request settles (success: %s)", async (succeeds) => {
    const pending = deferred<{ ok: boolean; message: string; isInactive?: boolean }>();
    remote.setChildInactiveInSupabase.mockReturnValueOnce(pending.promise)
      .mockResolvedValue({ ok: true, message: "", isInactive: false });
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let firstSave!: Promise<{ ok: boolean; message: string }>;
    act(() => { firstSave = result.current.setChildInactive("child-1", true); });
    await act(async () => {
      expect(await result.current.setChildInactive("child-1", false)).toMatchObject({ ok: false, message: expect.stringContaining("잠시 후") });
    });
    expect(remote.setChildInactiveInSupabase).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve(succeeds ? { ok: true, message: "", isInactive: true } : { ok: false, message: "연결 실패" });
      expect((await firstSave).ok).toBe(succeeds);
    });
    await act(async () => { expect((await result.current.setChildInactive("child-1", false)).ok).toBe(true); });
    expect(remote.setChildInactiveInSupabase).toHaveBeenCalledTimes(2);
    expect(result.current.store.children[0].isInactive).toBe(false);
  });

  it("invalidates an old response across a group round trip and keeps the pending child locked", async () => {
    const pending = deferred<{ ok: boolean; message: string; isInactive: boolean }>();
    remote.setChildInactiveInSupabase.mockReturnValueOnce(pending.promise)
      .mockResolvedValue({ ok: true, message: "", isInactive: false });
    const reloadedStore = createStore();
    reloadedStore.children[0] = { ...reloadedStore.children[0], name: "다시 불러온 이름", isInactive: true };
    const awanaStore = { ...createEmptyFamilyOpenStore(), children: [{ id: "child-awana", name: "AWANA 아이", classId: "", isActive: true }] };
    remote.loadFamilyOpenStoreFromSupabase
      .mockResolvedValueOnce({ ok: true, store: createStore() })
      .mockResolvedValueOnce({ ok: true, store: awanaStore })
      .mockResolvedValueOnce({ ok: true, store: reloadedStore });
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let oldSave!: Promise<{ ok: boolean; message: string }>;
    act(() => { oldSave = result.current.setChildInactive("child-1", false); });
    act(() => { result.current.setMinistryGroup("awana"); });
    await waitFor(() => expect(result.current.store).toEqual(awanaStore));
    act(() => { result.current.setMinistryGroup("elementary"); });
    await waitFor(() => expect(result.current.store).toEqual(reloadedStore));
    await act(async () => { expect((await result.current.setChildInactive("child-1", true)).ok).toBe(false); });
    expect(remote.setChildInactiveInSupabase).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve({ ok: true, message: "", isInactive: false });
      expect((await oldSave).ok).toBe(false);
    });
    expect(result.current.store).toEqual(reloadedStore);
    await act(async () => { expect((await result.current.setChildInactive("child-1", false)).ok).toBe(true); });
    expect(result.current.store.children[0]).toEqual({ ...reloadedStore.children[0], isInactive: false });
    expect(remote.setChildInactiveInSupabase).toHaveBeenCalledTimes(2);
  });

  it("lets another child save while the first child request is pending", async () => {
    const pending = deferred<{ ok: boolean; message: string; isInactive: boolean }>();
    const store = createStore();
    store.children.push({ id: "child-2", name: "두 번째 아이", classId: "", isActive: true });
    remote.loadFamilyOpenStoreFromSupabase.mockResolvedValue({ ok: true, store });
    remote.setChildInactiveInSupabase.mockReturnValueOnce(pending.promise)
      .mockResolvedValue({ ok: true, message: "", isInactive: true });
    const { result } = renderHook(() => useFamilyOpenStore(), { wrapper });
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let firstSave!: Promise<{ ok: boolean; message: string }>;
    act(() => { firstSave = result.current.setChildInactive("child-1", true); });
    await act(async () => { expect((await result.current.setChildInactive("child-2", true)).ok).toBe(true); });
    expect(result.current.store.children[1].isInactive).toBe(true);
    await act(async () => {
      pending.resolve({ ok: true, message: "", isInactive: true });
      expect((await firstSave).ok).toBe(true);
    });
    expect(result.current.store.children.every((child) => child.isInactive)).toBe(true);
  });
});