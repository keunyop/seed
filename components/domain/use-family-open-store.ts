"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { applyLongAbsenceStates } from "@/lib/family/long-absence";
import { createEmptyFamilyOpenStore } from "@/lib/family/default-store";
import {
  DEFAULT_MINISTRY_GROUP,
  MINISTRY_GROUP_STORAGE_KEY,
  isMinistryGroup,
  type MinistryGroup,
} from '@/lib/family/ministry-group';
import { isValidBirthMonthDay, parseBirthDateParts } from "@/lib/family/stats";
import { LEGACY_LOCAL_STORE_KEY } from "@/lib/family/store-persistence";
import {
  saveAttendanceMemoToSupabase,
  saveAttendanceRecordNoteToSupabase,
  saveAttendanceRecordToSupabase,
  saveChildPhotoToSupabase,
  loadChildLongAbsenceStatesFromSupabase,
  setChildLongAbsenceInSupabase,
  setChildInactiveInSupabase,
  loadFamilyOpenStoreFromSupabase,
  setAttendanceMemoAcknowledgementInSupabase,
  saveAttendanceSessionToSupabase,
  saveFamilyOpenStoreToSupabase,
} from "@/lib/family/supabase-store";
import { getDataUrlByteSize, PHOTO_DATA_URL_MAX_BYTES } from "@/lib/family/photo-data-url";
import type {
  AttendanceMemo,
  AttendanceRecord,
  AttendanceSession,
  ChildGender,
  FamilyChild,
  FamilyOpenStore,
  ParentContact,
  ParentRelation,
} from "@/lib/family/types";

type SaveState = "idle" | "loading" | "saved" | "error";
type SaveResult = { ok: boolean; message: string };

const MINISTRY_GROUP_CHANGE_EVENT = 'seed-ministry-group-change';
let sessionMinistryGroup: MinistryGroup = DEFAULT_MINISTRY_GROUP;

type ParentInput = {
  id?: string;
  relation?: ParentRelation;
  name: string;
  phone: string;
};

type AddChildInput = {
  name: string;
  classId: string;
  birthDate?: string;
  birthMonth?: number;
  birthDay?: number;
  photoDataUrl?: string;
  gender?: ChildGender;
  parents?: ParentInput[];
  address?: string;
  email?: string;
  registeredAt?: string;
  notes?: string;
};

type UpdateChildInput = AddChildInput & {
  id: string;
};

type TeacherInput = {
  name: string;
  birthMonth: number;
  birthDay: number;
  classId: string;
  phone?: string;
  photoDataUrl?: string;
  isAdmin?: boolean;
};

type AddTeacherInput = TeacherInput;

type UpdateTeacherInput = TeacherInput & {
  id: string;
};

type UpdateClassInput = {
  id: string;
  name: string;
  teacherId: string;
};

type SaveAttendanceMemoInput = {
  sessionDate: string;
  classId?: string;
  teacherId: string;
  note: string;
  isSecret: boolean;
};

function createId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now().toString(36)}`;
}

function createUuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    const nibble = character === "x" ? value : (value & 0x3) | 0x8;
    return nibble.toString(16);
  });
}

function getLocalIsoDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function normalizeOptionalText(value?: string) {
  const trimmed = value?.trim() ?? "";
  return trimmed || undefined;
}

function normalizeMonthDay(month: number, day: number) {
  return {
    birthMonth: Number(month),
    birthDay: Number(day),
  };
}

function parseOptionalChildBirthDate(input?: { birthDate?: string; birthMonth?: number; birthDay?: number }) {
  const birthDate = input?.birthDate?.trim() ?? "";
  const parsedBirthDate = birthDate ? parseBirthDateParts(birthDate) : null;

  if (birthDate && !parsedBirthDate) {
    return { ok: false as const, message: "생년월일을 확인해 주세요." };
  }

  const birthMonth = parsedBirthDate?.month ?? input?.birthMonth;
  const birthDay = parsedBirthDate?.day ?? input?.birthDay;
  if ((birthMonth || birthDay) && !isValidBirthMonthDay(birthMonth ?? 0, birthDay ?? 0)) {
    return { ok: false as const, message: "생년월일을 확인해 주세요." };
  }

  return {
    ok: true as const,
    birthDate: birthDate || undefined,
    birthYear: parsedBirthDate?.year,
    birthMonth,
    birthDay,
  };
}

function removeLegacyLocalStore() {
  try {
    window.localStorage.removeItem(LEGACY_LOCAL_STORE_KEY);
  } catch {
    // Storage access can be blocked; Supabase remains the source of truth.
  }
}

function readStoredMinistryGroup(): MinistryGroup {
  if (typeof window === 'undefined') {
    return DEFAULT_MINISTRY_GROUP;
  }

  try {
    const storedValue = window.localStorage.getItem(MINISTRY_GROUP_STORAGE_KEY);
    return isMinistryGroup(storedValue) ? storedValue : sessionMinistryGroup;
  } catch {
    return sessionMinistryGroup;
  }
}

function subscribeMinistryGroup(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  window.addEventListener('storage', callback);
  window.addEventListener(MINISTRY_GROUP_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(MINISTRY_GROUP_CHANGE_EVENT, callback);
  };
}

function writeStoredMinistryGroup(ministryGroup: MinistryGroup) {
  sessionMinistryGroup = ministryGroup;
  try {
    window.localStorage.setItem(MINISTRY_GROUP_STORAGE_KEY, ministryGroup);
  } catch {
    // The selection still works for this tab when storage is unavailable.
  }
  window.dispatchEvent(new Event(MINISTRY_GROUP_CHANGE_EVENT));
}

function cloneAttendanceRecords(records: AttendanceSession["records"]) {
  return Object.fromEntries(
    Object.entries(records).map(([childId, record]) => [
      childId,
      { status: record.status, qtCompleted: record.qtCompleted, note: record.note } satisfies AttendanceRecord,
    ]),
  );
}

function useFamilyOpenStoreState() {
  const [store, setStore] = useState<FamilyOpenStore>(() => createEmptyFamilyOpenStore());
  const [saveState, setSaveState] = useState<SaveState>("loading");
  const [isReady, setIsReady] = useState(false);
  const [longAbsenceError, setLongAbsenceError] = useState("");
  const longAbsenceRequestRef = useRef(0);
  const hasLoadedStoreRef = useRef(false);
  const inactiveStoreGenerationRef = useRef(0);
  const inactiveSaveRequestsRef = useRef(new Map<string, symbol>());
  const ministryGroup = useSyncExternalStore(
    subscribeMinistryGroup,
    readStoredMinistryGroup,
    () => DEFAULT_MINISTRY_GROUP,
  );
  const saveRequestIdRef = useRef(0);
  const activeMinistryGroupRef = useRef<MinistryGroup>(ministryGroup);

  const setMinistryGroup = useCallback(
    (nextGroup: MinistryGroup) => {
      if (nextGroup === ministryGroup) {
        return;
      }

      activeMinistryGroupRef.current = nextGroup;
      inactiveStoreGenerationRef.current += 1;
      hasLoadedStoreRef.current = false;
      saveRequestIdRef.current += 1;
      setStore(createEmptyFamilyOpenStore());
      setSaveState('loading');
      setIsReady(false);

      writeStoredMinistryGroup(nextGroup);
    },
    [ministryGroup],
  );

  useEffect(() => {
    let isCancelled = false;
    const loadingGroup = ministryGroup;
    activeMinistryGroupRef.current = loadingGroup;

    async function loadStore() {
      inactiveStoreGenerationRef.current += 1;
      removeLegacyLocalStore();
      hasLoadedStoreRef.current = false;
      setStore(createEmptyFamilyOpenStore());
      setSaveState("loading");
      setIsReady(false);
      setLongAbsenceError("");
      longAbsenceRequestRef.current += 1;

      const result = await loadFamilyOpenStoreFromSupabase(loadingGroup).catch(() => ({
        ok: false as const, store: createEmptyFamilyOpenStore(), message: "데이터를 다시 불러와 주세요.",
      }));
      if (isCancelled || activeMinistryGroupRef.current !== loadingGroup) {
        return;
      }

      hasLoadedStoreRef.current = result.ok;
      setStore(result.store);
      if (!result.ok && loadingGroup === "elementary") {
        setLongAbsenceError("아이와 장결 정보를 불러오지 못했습니다. 다시 불러와 주세요.");
      }
      setSaveState(result.ok ? "saved" : "error");
      setIsReady(result.ok);
    }

    void loadStore();

    return () => {
      isCancelled = true;
      inactiveStoreGenerationRef.current += 1;
    };
  }, [ministryGroup]);

  const runRemoteSave = useCallback(async <T extends SaveResult>(operation: () => Promise<T>): Promise<T | { ok: false; message: string }> => {
    const operationGroup = activeMinistryGroupRef.current;
    const requestId = saveRequestIdRef.current + 1;
    saveRequestIdRef.current = requestId;
    setSaveState("loading");

    let result: T | { ok: false; message: string };
    try {
      result = await operation();
    } catch {
      result = { ok: false, message: "네트워크 연결을 확인한 뒤 다시 저장해 주세요." };
    }

    if (saveRequestIdRef.current === requestId && activeMinistryGroupRef.current === operationGroup) {
      setSaveState(result.ok ? "saved" : "error");
    }

    return result;
  }, []);

  const refreshLongAbsence = useCallback(async () => {
    if (ministryGroup !== "elementary") return { ok: true, message: "" };
    const requestId = ++longAbsenceRequestRef.current;
    try {
      const result = await loadChildLongAbsenceStatesFromSupabase();
      if (activeMinistryGroupRef.current !== ministryGroup || requestId !== longAbsenceRequestRef.current) {
        return { ok: true, message: "" };
      }
      if (!result.ok) {
        setLongAbsenceError(result.message);
        return result;
      }
      setStore((current) => ({ ...current, children: applyLongAbsenceStates(current.children, result.states) }));
      setLongAbsenceError("");
      return { ok: true, message: "" };
    } catch {
      const message = "장결 정보를 갱신하지 못했습니다. 다시 불러와 주세요.";
      if (activeMinistryGroupRef.current === ministryGroup && requestId === longAbsenceRequestRef.current) {
        setLongAbsenceError(message);
      }
      return { ok: false, message };
    }
  }, [ministryGroup]);

  useEffect(() => {
    if (!isReady || ministryGroup !== "elementary") return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshLongAbsence();
    };
    // A server read keeps the organization-local Sunday boundary correct in an open tab.
    const interval = window.setInterval(refreshWhenVisible, 60_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [isReady, ministryGroup, refreshLongAbsence]);

  const setChildLongAbsence = useCallback(async (childId: string, checked: boolean) => {
    if (!hasLoadedStoreRef.current || ministryGroup !== "elementary" || !store.children.some((child) => child.id === childId && child.isActive)) {
      return { ok: false, message: "초등부 아이 정보를 찾을 수 없습니다." };
    }
    const requestId = ++longAbsenceRequestRef.current;
    const result = await runRemoteSave(() => setChildLongAbsenceInSupabase(childId, checked, ministryGroup));
    if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) return result;
    if (requestId === longAbsenceRequestRef.current) {
      longAbsenceRequestRef.current += 1;
      setStore((current) => ({ ...current, children: applyLongAbsenceStates(current.children, result.states) }));
      setLongAbsenceError("");
    } else {
      const refreshResult = await refreshLongAbsence();
      if (!refreshResult.ok) return refreshResult;
    }
    return { ok: true, message: "" };
  }, [ministryGroup, refreshLongAbsence, runRemoteSave, store.children]);

  const setChildInactive = useCallback(async (childId: string, checked: boolean) => {
    if (!hasLoadedStoreRef.current || ministryGroup !== "elementary" || !store.children.some((child) => child.id === childId && child.isActive)) {
      return { ok: false, message: "초등부 아이 정보를 찾을 수 없습니다." };
    }
    const requestKey = `${ministryGroup}:${childId}`;
    if (inactiveSaveRequestsRef.current.has(requestKey)) {
      return { ok: false, message: "비활동 상태를 저장하는 중입니다. 잠시 후 다시 시도해 주세요." };
    }
    const requestToken = Symbol(requestKey);
    const storeGeneration = inactiveStoreGenerationRef.current;
    inactiveSaveRequestsRef.current.set(requestKey, requestToken);
    try {
      const result = await runRemoteSave(() => setChildInactiveInSupabase(childId, checked, ministryGroup));
      if (!result.ok) return result;
      if (activeMinistryGroupRef.current !== ministryGroup ||
          inactiveStoreGenerationRef.current !== storeGeneration ||
          inactiveSaveRequestsRef.current.get(requestKey) !== requestToken) {
        return { ok: false, message: "화면이 변경되었습니다. 아이 정보를 다시 확인해 주세요." };
      }
      setStore((current) => ({
        ...current,
        children: current.children.map((child) => child.id === childId ? { ...child, isInactive: result.isInactive } : child),
      }));
      return { ok: true, message: "" };
    } finally {
      if (inactiveSaveRequestsRef.current.get(requestKey) === requestToken) {
        inactiveSaveRequestsRef.current.delete(requestKey);
      }
    }
  }, [ministryGroup, runRemoteSave, store.children]);

  const saveStore = useCallback(
    (nextStore: FamilyOpenStore) => {
      if (!hasLoadedStoreRef.current) return;
      void runRemoteSave(() => saveFamilyOpenStoreToSupabase(nextStore, ministryGroup)).then((result) => {
        if (result.ok && activeMinistryGroupRef.current === ministryGroup) void refreshLongAbsence();
      });
    },
    [ministryGroup, refreshLongAbsence, runRemoteSave],
  );

  const persist = useCallback(
    (nextStore: FamilyOpenStore) => {
      if (!hasLoadedStoreRef.current) return;
      setStore(nextStore);
      saveStore(nextStore);
    },
    [saveStore],
  );

  const addChild = useCallback(
    (input: AddChildInput) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const name = input.name.trim();
      if (!name) {
        return { ok: false, message: "아이 이름을 입력해 주세요." };
      }

      const birth = parseOptionalChildBirthDate(input);
      if (!birth.ok) {
        return { ok: false, message: birth.message };
      }

      if (input.classId && !store.classes.some((item) => item.id === input.classId)) {
        return { ok: false, message: "반을 선택해 주세요." };
      }

      const registeredAt = input.registeredAt?.trim() || getLocalIsoDate();
      if (!parseBirthDateParts(registeredAt)) {
        return { ok: false, message: "등록일을 확인해 주세요." };
      }

      const email = normalizeOptionalText(input.email);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, message: "이메일 형식을 확인해 주세요." };
      }

      const parents: ParentContact[] = (input.parents ?? [])
        .map((parent) => ({
          id: createId("parent"),
          relation: parent.relation ?? "other",
          name: parent.name.trim(),
          phone: parent.phone.trim(),
        }))
        .filter((parent) => parent.name || parent.phone);

      const child: FamilyChild = {
        id: createId("child"),
        name,
        classId: input.classId,
        photoDataUrl: normalizeOptionalText(input.photoDataUrl),
        gender: input.gender ?? "unspecified",
        birthDate: birth.birthDate,
        birthYear: birth.birthYear,
        birthMonth: birth.birthMonth,
        birthDay: birth.birthDay,
        parents,
        address: normalizeOptionalText(input.address),
        email,
        registeredAt,
        notes: normalizeOptionalText(input.notes),
        isActive: true,
      };

      persist({
        ...store,
        children: [...store.children, child],
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const addTeacher = useCallback(
    (input: AddTeacherInput) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const name = input.name.trim();
      const { birthMonth, birthDay } = normalizeMonthDay(input.birthMonth, input.birthDay);

      if (!name) {
        return { ok: false, message: "선생님 이름을 입력해 주세요." };
      }

      if (!isValidBirthMonthDay(birthMonth, birthDay)) {
        return { ok: false, message: "생일 월/일을 확인해 주세요." };
      }

      if (input.classId && !store.classes.some((item) => item.id === input.classId)) {
        return { ok: false, message: "반을 선택해 주세요." };
      }

      const teacherId = createId("teacher");
      const hasActiveAdmin = store.teachers.some((teacher) => teacher.isActive && teacher.isAdmin);
      persist({
        ...store,
        teachers: [
          ...store.teachers,
          {
            id: teacherId,
            name,
            photoDataUrl: normalizeOptionalText(input.photoDataUrl),
            birthDate: undefined,
            birthMonth,
            birthDay,
            phone: normalizeOptionalText(input.phone),
            isAdmin: input.isAdmin ?? !hasActiveAdmin,
            isActive: true,
          },
        ],
        classes: store.classes.map((item) => (item.id === input.classId ? { ...item, teacherId } : item)),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const updateTeacher = useCallback(
    (input: UpdateTeacherInput) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const name = input.name.trim();
      const { birthMonth, birthDay } = normalizeMonthDay(input.birthMonth, input.birthDay);
      const currentTeacher = store.teachers.find((teacher) => teacher.id === input.id && teacher.isActive);

      if (!currentTeacher) {
        return { ok: false, message: "선생님 정보를 찾을 수 없습니다." };
      }

      if (!name) {
        return { ok: false, message: "선생님 이름을 입력해 주세요." };
      }

      if (!isValidBirthMonthDay(birthMonth, birthDay)) {
        return { ok: false, message: "생일 월/일을 확인해 주세요." };
      }

      if (input.classId && !store.classes.some((item) => item.id === input.classId)) {
        return { ok: false, message: "반을 선택해 주세요." };
      }

      const nextIsAdmin = input.isAdmin ?? currentTeacher.isAdmin;
      const activeAdminCount = store.teachers.filter((teacher) => teacher.isActive && teacher.isAdmin).length;
      if (currentTeacher.isAdmin && !nextIsAdmin && activeAdminCount <= 1) {
        return { ok: false, message: "관리자는 최소 1명 이상 필요합니다." };
      }

      persist({
        ...store,
        teachers: store.teachers.map((teacher) =>
          teacher.id === input.id
            ? {
                ...teacher,
                name,
                photoDataUrl: normalizeOptionalText(input.photoDataUrl),
                birthDate: undefined,
                birthMonth,
                birthDay,
                phone: normalizeOptionalText(input.phone),
                isAdmin: nextIsAdmin,
              }
            : teacher,
        ),
        classes: store.classes.map((item) => {
          if (item.id === input.classId) {
            return { ...item, teacherId: input.id };
          }

          if (item.teacherId === input.id) {
            return { ...item, teacherId: undefined };
          }

          return item;
        }),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const deleteTeacher = useCallback(
    (teacherId: string) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const currentTeacher = store.teachers.find((teacher) => teacher.id === teacherId && teacher.isActive);
      if (!currentTeacher) {
        return { ok: false, message: "선생님 정보를 찾을 수 없습니다." };
      }

      const activeAdminCount = store.teachers.filter((teacher) => teacher.isActive && teacher.isAdmin).length;
      if (currentTeacher.isAdmin && activeAdminCount <= 1) {
        return { ok: false, message: "관리자는 최소 1명 이상 필요합니다." };
      }

      persist({
        ...store,
        teachers: store.teachers.map((teacher) => (teacher.id === teacherId ? { ...teacher, isActive: false } : teacher)),
        classes: store.classes.map((item) => (item.teacherId === teacherId ? { ...item, teacherId: undefined } : item)),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const addClass = useCallback(
    (input: { name: string; teacherId: string }) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const name = input.name.trim();
      if (!name) {
        return { ok: false, message: "반 이름을 입력해 주세요." };
      }

      const teacherId = normalizeOptionalText(input.teacherId);

      if (teacherId && !store.teachers.some((teacher) => teacher.id === teacherId && teacher.isActive)) {
        return { ok: false, message: "담임 선생님을 선택해 주세요." };
      }

      persist({
        ...store,
        classes: [...store.classes, { id: createId("class"), name, teacherId }],
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const updateClass = useCallback(
    (input: UpdateClassInput) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const name = input.name.trim();
      const currentClass = store.classes.find((item) => item.id === input.id);

      if (!currentClass) {
        return { ok: false, message: "반 정보를 찾을 수 없습니다." };
      }

      if (!name) {
        return { ok: false, message: "반 이름을 입력해 주세요." };
      }

      const teacherId = normalizeOptionalText(input.teacherId);

      if (teacherId && !store.teachers.some((teacher) => teacher.id === teacherId && teacher.isActive)) {
        return { ok: false, message: "담임 선생님을 선택해 주세요." };
      }

      persist({
        ...store,
        classes: store.classes.map((item) => (item.id === input.id ? { ...item, name, teacherId } : item)),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const deleteClass = useCallback(
    (classId: string) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const currentClass = store.classes.find((item) => item.id === classId);

      if (!currentClass) {
        return { ok: false, message: "반 정보를 찾을 수 없습니다." };
      }

      persist({
        ...store,
        classes: store.classes.filter((item) => item.id !== classId),
        children: store.children.map((child) => (child.classId === classId ? { ...child, classId: "" } : child)),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const updateChild = useCallback(
    (input: UpdateChildInput) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const name = input.name.trim();
      if (!name) {
        return { ok: false, message: "이름을 입력해 주세요." };
      }

      const currentChild = store.children.find((child) => child.id === input.id);
      if (!currentChild) {
        return { ok: false, message: "아이 정보를 찾을 수 없습니다." };
      }

      const birth = parseOptionalChildBirthDate(input);
      if (!birth.ok) {
        return { ok: false, message: birth.message };
      }

      if (input.classId && !store.classes.some((item) => item.id === input.classId)) {
        return { ok: false, message: "반을 선택해 주세요." };
      }

      const registeredAt = input.registeredAt === undefined ? currentChild.registeredAt : normalizeOptionalText(input.registeredAt);
      if (registeredAt && !parseBirthDateParts(registeredAt)) {
        return { ok: false, message: "등록일을 확인해 주세요." };
      }

      const email = normalizeOptionalText(input.email);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, message: "이메일 형식을 확인해 주세요." };
      }

      const parents: ParentContact[] = (input.parents ?? [])
        .map((parent) => ({
          id: parent.id ?? createId("parent"),
          relation: parent.relation ?? "other",
          name: parent.name.trim(),
          phone: parent.phone.trim(),
        }))
        .filter((parent) => parent.name || parent.phone);

      const updatedChild: FamilyChild = {
        ...currentChild,
        name,
        classId: input.classId,
        photoDataUrl: normalizeOptionalText(input.photoDataUrl),
        gender: input.gender ?? "unspecified",
        birthDate: birth.birthDate,
        birthYear: birth.birthYear,
        birthMonth: birth.birthMonth,
        birthDay: birth.birthDay,
        parents,
        address: normalizeOptionalText(input.address),
        email,
        registeredAt,
        notes: normalizeOptionalText(input.notes),
      };

      persist({
        ...store,
        children: store.children.map((child) => (child.id === input.id ? updatedChild : child)),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const deleteChild = useCallback(
    (childId: string) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const currentChild = store.children.find((child) => child.id === childId && child.isActive);

      if (!currentChild) {
        return { ok: false, message: "아이 정보를 찾을 수 없습니다." };
      }

      persist({
        ...store,
        children: store.children.map((child) => (child.id === childId ? { ...child, isActive: false } : child)),
      });

      return { ok: true, message: "" };
    },
    [persist, store],
  );

  const saveChildPhoto = useCallback(
    async (childId: string, photoDataUrl: string) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const currentChild = store.children.find((child) => child.id === childId && child.isActive);
      if (!currentChild) {
        return { ok: false, message: "아이 정보를 찾을 수 없습니다." };
      }

      if (!photoDataUrl.startsWith("data:image/") || getDataUrlByteSize(photoDataUrl) > PHOTO_DATA_URL_MAX_BYTES) {
        return { ok: false, message: "사진 형식이나 크기를 확인한 뒤 다시 선택해 주세요." };
      }

      const result = await runRemoteSave(() => saveChildPhotoToSupabase(childId, photoDataUrl, ministryGroup));
      if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) {
        return result;
      }

      setStore((current) => ({
        ...current,
        children: current.children.map((child) =>
          child.id === childId ? { ...child, photoDataUrl } : child,
        ),
      }));

      return result;
    },
    [ministryGroup, runRemoteSave, store.children],
  );

  const saveAttendanceRecord = useCallback(
    async (sessionDate: string, childId: string, record: AttendanceRecord) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      longAbsenceRequestRef.current += 1;
      const savedAt = new Date().toISOString();
      const nextRecord: AttendanceRecord = {
        status: record.status,
        qtCompleted: record.qtCompleted,
      };
      const result = await runRemoteSave(() =>
        saveAttendanceRecordToSupabase(sessionDate, childId, nextRecord, savedAt, ministryGroup),
      );

      if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) {
        return result;
      }

      setStore((current) => {
        const session = current.attendanceByDate[sessionDate] ?? {
          sessionDate,
          records: {},
          note: "",
          shareWithPastor: false,
          savedAt: "",
        };

        return {
          ...current,
          attendanceByDate: {
            ...current.attendanceByDate,
            [sessionDate]: {
              ...session,
              savedAt,
              records: {
                ...session.records,
                [childId]: { ...nextRecord, note: session.records[childId]?.note },
              },
            },
          },
        };
      });

      const absenceResult = await refreshLongAbsence();
      return absenceResult.ok ? result : { ok: false, message: "출석은 저장되었지만 장결 갱신에 실패했습니다. 다시 저장해 주세요." };
    },
    [ministryGroup, refreshLongAbsence, runRemoteSave],
  );

  const saveAttendanceRecordNote = useCallback(
    async (sessionDate: string, childId: string, value: string) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      if (!store.children.some((child) => child.id === childId && child.isActive)) {
        return { ok: false, message: "아이 정보를 찾을 수 없습니다." };
      }

      const note = value.trim();
      if (note.length > 100) {
        return { ok: false, message: "아이 메모는 100자 이내로 입력해 주세요." };
      }

      const savedAt = new Date().toISOString();
      const result = await runRemoteSave(() =>
        saveAttendanceRecordNoteToSupabase(sessionDate, childId, note, savedAt, ministryGroup),
      );

      if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) {
        return result;
      }

      setStore((current) => {
        const session = current.attendanceByDate[sessionDate] ?? {
          sessionDate,
          records: {},
          note: "",
          shareWithPastor: false,
          savedAt: "",
        };
        const currentRecord = session.records[childId] ?? { qtCompleted: false };

        return {
          ...current,
          attendanceByDate: {
            ...current.attendanceByDate,
            [sessionDate]: {
              ...session,
              savedAt,
              records: {
                ...session.records,
                [childId]: { ...currentRecord, note: note || undefined },
              },
            },
          },
        };
      });

      return result;
    },
    [ministryGroup, runRemoteSave, store.children],
  );

  const saveAttendanceMemo = useCallback(
    async (input: SaveAttendanceMemoInput) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const note = input.note.trim();
      if (!note) {
        return { ok: false, message: "메모 내용을 입력해 주세요." };
      }

      if (!store.teachers.some((teacher) => teacher.id === input.teacherId && teacher.isActive)) {
        return { ok: false, message: "로그인한 선생님 정보를 찾을 수 없습니다." };
      }

      if (input.classId && !store.classes.some((item) => item.id === input.classId)) {
        return { ok: false, message: "반을 선택해 주세요." };
      }

      const savedAt = new Date().toISOString();
      const nextMemo: AttendanceMemo = {
        id: createUuid(),
        sessionDate: input.sessionDate,
        classId: input.classId,
        teacherId: input.teacherId,
        note,
        isSecret: input.isSecret,
        savedAt,
      };
      const result = await runRemoteSave(() => saveAttendanceMemoToSupabase(nextMemo, ministryGroup));

      if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) {
        return result;
      }

      setStore((current) => ({
        ...current,
        attendanceMemos: [nextMemo, ...current.attendanceMemos],
      }));

      return result;
    },
    [ministryGroup, runRemoteSave, store.classes, store.teachers],
  );

  const setAttendanceMemoAcknowledged = useCallback(
    async (memoId: string, acknowledged: boolean, teacherId: string) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      if (!store.attendanceMemos.some((memo) => memo.id === memoId)) {
        return { ok: false, message: "메모를 찾을 수 없습니다." };
      }

      if (
        !store.teachers.some(
          (teacher) => teacher.id === teacherId && teacher.isActive && teacher.isAdmin,
        )
      ) {
        return { ok: false, message: "관리자만 메모를 확인 처리할 수 있습니다." };
      }

      const acknowledgedAt = acknowledged ? new Date().toISOString() : undefined;
      const acknowledgedByTeacherId = acknowledged ? teacherId : undefined;
      const result = await runRemoteSave(() =>
        setAttendanceMemoAcknowledgementInSupabase(
          memoId,
          acknowledgedAt,
          acknowledgedByTeacherId,
          ministryGroup,
        ),
      );

      if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) {
        return result;
      }

      setStore((current) => ({
        ...current,
        attendanceMemos: current.attendanceMemos.map((memo) =>
          memo.id === memoId
            ? { ...memo, acknowledgedAt, acknowledgedByTeacherId }
            : memo,
        ),
      }));

      return result;
    },
    [ministryGroup, runRemoteSave, store.attendanceMemos, store.teachers],
  );

  const saveAttendanceSession = useCallback(
    async (
      sessionDate: string,
      records: FamilyOpenStore["attendanceByDate"][string]["records"],
      note: string,
      shareWithPastor: boolean,
    ) => {
      if (!hasLoadedStoreRef.current) return { ok: false, message: "데이터를 먼저 다시 불러와 주세요." };
      const nextSession: AttendanceSession = {
        sessionDate,
        records: cloneAttendanceRecords(records),
        note,
        shareWithPastor,
        savedAt: new Date().toISOString(),
      };
      const result = await runRemoteSave(() => saveAttendanceSessionToSupabase(nextSession, ministryGroup));

      if (!result.ok || activeMinistryGroupRef.current !== ministryGroup) {
        return result;
      }

      setStore((current) => {
        const session = current.attendanceByDate[sessionDate] ?? {
          sessionDate,
          records: {},
          note: "",
          savedAt: "",
        };

        return {
          ...current,
          attendanceByDate: {
            ...current.attendanceByDate,
            [sessionDate]: {
              ...session,
              ...nextSession,
            },
          },
        };
      });

      await refreshLongAbsence();
      return result;
    },
    [ministryGroup, refreshLongAbsence, runRemoteSave],
  );

  return useMemo(
    () => ({
      store,
      saveState,
      isReady,
      ministryGroup,
      setMinistryGroup,
      addChild,
      addClass,
      addTeacher,
      updateChild,
      saveChildPhoto,
      setChildLongAbsence,
      setChildInactive,
      longAbsenceError,
      refreshLongAbsence,
      updateClass,
      updateTeacher,
      deleteChild,
      deleteClass,
      deleteTeacher,
      saveAttendanceRecord,
      saveAttendanceRecordNote,
      saveAttendanceMemo,
      setAttendanceMemoAcknowledged,
      saveAttendanceSession,
    }),
    [
      addChild,
      addClass,
      addTeacher,
      deleteChild,
      deleteClass,
      deleteTeacher,
      isReady,
      ministryGroup,
      saveAttendanceMemo,
      saveAttendanceRecord,
      saveAttendanceRecordNote,
      setAttendanceMemoAcknowledged,
      saveAttendanceSession,
      saveState,
      setMinistryGroup,
      store,
      updateChild,
      saveChildPhoto,
      setChildLongAbsence,
      setChildInactive,
      longAbsenceError,
      refreshLongAbsence,
      updateClass,
      updateTeacher,
    ],
  );
}

type FamilyOpenStoreContextValue = ReturnType<typeof useFamilyOpenStoreState>;

const FamilyOpenStoreContext = createContext<FamilyOpenStoreContextValue | null>(null);

export function FamilyOpenStoreProvider({ children }: { children: ReactNode }) {
  const value = useFamilyOpenStoreState();

  return createElement(FamilyOpenStoreContext.Provider, { value }, children);
}

export function useFamilyOpenStore() {
  const value = useContext(FamilyOpenStoreContext);

  if (!value) {
    throw new Error("useFamilyOpenStore must be used inside FamilyOpenStoreProvider");
  }

  return value;
}
