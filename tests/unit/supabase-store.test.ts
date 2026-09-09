import { describe, expect, it, vi } from "vitest";
import {
  createAttendanceMemoInsertRow,
  createAttendanceRecordNoteUpsertRow,
  createAttendanceRecordUpsertRow,
  createAttendanceRecordInsertRows,
  createAttendanceSessionUpsertRow,
  createAttendanceSessionTouchRow,
  createChildPhotoUpdateRow,
  DEFAULT_ORGANIZATION_ID,
  saveChildPhotoWithClient,
  setAttendanceMemoAcknowledgementWithClient,
  saveFamilyOpenStoreWithClient,
  setChildLongAbsenceWithClient,
  setChildInactiveWithClient,
  loadChildLongAbsenceStatesWithClient,
} from "@/lib/family/supabase-store";
import type { AttendanceSession, FamilyOpenStore } from "@/lib/family/types";

type RecordedMutation = {
  operation: "delete" | "insert" | "update" | "upsert";
  filters?: Array<[string, unknown]>;
  options?: unknown;
  table: string;
  value?: unknown;
};

type MockFilterResult = { data: unknown; error: null };
type MockFilterChain = PromiseLike<MockFilterResult> & {
  eq: (column: string, filterValue: unknown) => MockFilterChain;
};

function createMockFilterChain(
  result: MockFilterResult,
  onFilter?: (column: string, filterValue: unknown) => void,
) {
  const promise = Promise.resolve(result);
  const chain: MockFilterChain = {
    eq(column, filterValue) {
      onFilter?.(column, filterValue);
      return chain;
    },
    then: promise.then.bind(promise),
  };
  return chain;
}

function createSupabaseClientMock(options?: { updateData?: { id: string } | null; updateError?: { message: string } | null }) {
  const mutations: RecordedMutation[] = [];
  const client = {
    from(table: string) {
      return {
        delete() {
          const mutation: RecordedMutation = { operation: "delete", table, filters: [] };
          mutations.push(mutation);
          return createMockFilterChain(
            { data: null, error: null },
            (column, filterValue) => mutation.filters?.push([column, filterValue]),
          );
        },
        insert: async (value: unknown) => {
          mutations.push({ operation: "insert", table, value });
          return { data: null, error: null };
        },
        select() {
          return createMockFilterChain({ data: [], error: null });
        },
        update(value: unknown) {
          const mutation: RecordedMutation = { operation: "update", table, value, filters: [] };
          mutations.push(mutation);
          const chain = {
            eq(column: string, filterValue: unknown) {
              mutation.filters?.push([column, filterValue]);
              return chain;
            },
            select() {
              return {
                maybeSingle: async () => ({
                  data: options && "updateData" in options ? options.updateData : { id: "updated-row" },
                  error: options?.updateError ?? null,
                }),
              };
            },
            get data() {
              return null;
            },
            get error() {
              return options?.updateError ?? null;
            },
          };
          return chain;
        },
        upsert: async (value: unknown, options?: unknown) => {
          mutations.push({ operation: "upsert", options, table, value });
          return { data: null, error: null };
        },
      };
    },
  };

  return {
    client: client as unknown as Parameters<typeof saveFamilyOpenStoreWithClient>[0],
    mutations,
  };
}

describe("Supabase attendance write helpers", () => {
  it("builds one scoped attendance session row", () => {
    const session: AttendanceSession = {
      sessionDate: "2026-06-28",
      note: "이번 주 메모",
      shareWithPastor: true,
      savedAt: "2026-06-28T18:00:00.000Z",
      records: {},
    };

    expect(createAttendanceSessionUpsertRow(session)).toEqual({
      organization_id: DEFAULT_ORGANIZATION_ID,
      ministry_group: "elementary",
      session_date: "2026-06-28",
      note: "이번 주 메모",
      share_with_pastor: true,
      saved_at: "2026-06-28T18:00:00.000Z",
    });
  });

  it("builds record rows only for the saved session", () => {
    const rows = createAttendanceRecordInsertRows("session-1", {
      "child-1": { status: "present", qtCompleted: true, note: "기도 제목 있음" },
      "child-2": { qtCompleted: false },
    });

    expect(rows).toEqual([
      {
        organization_id: DEFAULT_ORGANIZATION_ID,
        ministry_group: "elementary",
        session_id: "session-1",
        child_id: "child-1",
        status: "present",
        qt_completed: true,
        note: "기도 제목 있음",
      },
      {
        organization_id: DEFAULT_ORGANIZATION_ID,
        ministry_group: "elementary",
        session_id: "session-1",
        child_id: "child-2",
        status: null,
        qt_completed: false,
        note: "",
      },
    ]);
  });

  it("builds a session touch row without memo fields", () => {
    expect(createAttendanceSessionTouchRow("2026-06-28", "2026-06-28T19:00:00.000Z")).toEqual({
      organization_id: DEFAULT_ORGANIZATION_ID,
      ministry_group: "elementary",
      session_date: "2026-06-28",
      saved_at: "2026-06-28T19:00:00.000Z",
    });
  });

  it("builds one record upsert row", () => {
    expect(
      createAttendanceRecordUpsertRow("session-1", "child-1", {
        status: "present",
        qtCompleted: true,
        note: "  짧은 메모  ",
      }),
    ).toEqual({
      organization_id: DEFAULT_ORGANIZATION_ID,
      ministry_group: "elementary",
      session_id: "session-1",
      child_id: "child-1",
      status: "present",
      qt_completed: true,
      });
  });

  it("builds a note-only upsert row without attendance fields", () => {
    expect(createAttendanceRecordNoteUpsertRow("session-1", "child-1", "  짧은 메모  ")).toEqual({
      organization_id: DEFAULT_ORGANIZATION_ID,
      ministry_group: "elementary",
      session_id: "session-1",
      child_id: "child-1",
      note: "짧은 메모",
    });
  });

  it("builds one attendance memo insert row", () => {
    expect(
      createAttendanceMemoInsertRow({
        id: "11111111-1111-4111-8111-111111111111",
        sessionDate: "2026-06-28",
        classId: "class-1",
        teacherId: "teacher-1",
        note: "반 메모",
        isSecret: true,
        savedAt: "2026-06-28T20:00:00.000Z",
      }),
    ).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      organization_id: DEFAULT_ORGANIZATION_ID,
      ministry_group: "elementary",
      session_date: "2026-06-28",
      class_id: "class-1",
      teacher_id: "teacher-1",
      note: "반 메모",
      is_secret: true,
      saved_at: "2026-06-28T20:00:00.000Z",
    });
  });

  it("patches only one organization-scoped child photo field", async () => {
    const { client, mutations } = createSupabaseClientMock();
    const photoDataUrl = "data:image/jpeg;base64,cGhvdG8=";

    expect(createChildPhotoUpdateRow(photoDataUrl)).toEqual({ photo_data_url: photoDataUrl });
    await expect(saveChildPhotoWithClient(client, "child-1", photoDataUrl, 'awana')).resolves.toEqual({
      ok: true,
      message: "",
    });

    expect(mutations.filter((mutation) => mutation.table === "children")).toEqual([
      {
        operation: "update",
        table: "children",
        value: { photo_data_url: photoDataUrl },
        filters: [
          ["organization_id", DEFAULT_ORGANIZATION_ID],
          ['ministry_group', 'awana'],
          ["id", "child-1"],
        ],
      },
    ]);
  });

  it("reports a safe failure when a child photo row is missing or the update fails", async () => {
    const missingRow = createSupabaseClientMock({ updateData: null });
    const failedUpdate = createSupabaseClientMock({ updateError: { message: "raw database details" } });

    await expect(
      saveChildPhotoWithClient(missingRow.client, "missing-child", "data:image/jpeg;base64,cGhvdG8="),
    ).resolves.toEqual({
      ok: false,
      message: "사진을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    });
    await expect(
      saveChildPhotoWithClient(failedUpdate.client, "child-1", "data:image/jpeg;base64,cGhvdG8="),
    ).resolves.toEqual({
      ok: false,
      message: "사진을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    });
  });

  it("patches only one organization-scoped memo acknowledgement and supports clearing it", async () => {
    const { client, mutations } = createSupabaseClientMock();
    const memoId = "11111111-1111-4111-8111-111111111111";

    await expect(
      setAttendanceMemoAcknowledgementWithClient(
        client,
        memoId,
        "2026-07-12T20:00:00.000Z",
        "teacher-admin",
        'awana',
      ),
    ).resolves.toEqual({ ok: true, message: "" });
    await expect(setAttendanceMemoAcknowledgementWithClient(client, memoId)).resolves.toEqual({
      ok: true,
      message: "",
    });

    expect(mutations.filter((mutation) => mutation.operation === "update")).toEqual([
      {
        operation: "update",
        table: "attendance_memos",
        value: {
          acknowledged_at: "2026-07-12T20:00:00.000Z",
          acknowledged_by_teacher_id: "teacher-admin",
        },
        filters: [
          ["organization_id", DEFAULT_ORGANIZATION_ID],
          ['ministry_group', 'awana'],
          ["id", memoId],
        ],
      },
      {
        operation: "update",
        table: "attendance_memos",
        value: {
          acknowledged_at: null,
          acknowledged_by_teacher_id: null,
        },
        filters: [
          ["organization_id", DEFAULT_ORGANIZATION_ID],
          ['ministry_group', 'elementary'],
          ["id", memoId],
        ],
      },
    ]);
  });

  it("upserts known memos without deleting memos created by another client", async () => {
    const { client, mutations } = createSupabaseClientMock();
    const store: FamilyOpenStore = {
      version: 1,
      teachers: [],
      classes: [],
      children: [],
      attendanceByDate: {},
      attendanceMemos: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          sessionDate: "2026-06-28",
          classId: "class-1",
          teacherId: "teacher-1",
          note: "기존 store에 있는 메모",
          isSecret: false,
          acknowledgedAt: "2026-07-12T20:00:00.000Z",
          acknowledgedByTeacherId: "teacher-admin",
          savedAt: "2026-06-28T20:00:00.000Z",
        },
      ],
    };

    await expect(saveFamilyOpenStoreWithClient(client, store, 'awana')).resolves.toEqual({ ok: true, message: "" });

    expect(
      mutations.some((mutation) => mutation.table === "attendance_memos" && mutation.operation === "delete"),
    ).toBe(false);
    expect(
      mutations.find((mutation) => mutation.table === "attendance_memos" && mutation.operation === "upsert"),
    ).toEqual({
      operation: "upsert",
      options: { onConflict: "id" },
      table: "attendance_memos",
      value: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          organization_id: DEFAULT_ORGANIZATION_ID,
          ministry_group: 'awana',
          session_date: "2026-06-28",
          class_id: "class-1",
          teacher_id: "teacher-1",
          note: "기존 store에 있는 메모",
          is_secret: false,
          saved_at: "2026-06-28T20:00:00.000Z",
        },
      ],
    });
  });
});


describe("long absence persistence", () => {
  const state = { child_id: "child-1", is_long_term_absent: false, consecutive_absence_weeks: 0, as_of_date: "2026-09-09" };

  it("uses the scoped RPC and trusts the database result for manual uncheck", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [state], error: null });
    const client = { rpc } as unknown as Parameters<typeof setChildLongAbsenceWithClient>[0];
    expect(await setChildLongAbsenceWithClient(client, "child-1", false)).toEqual({ ok: true, message: "", states: [state] });
    expect(rpc).toHaveBeenCalledWith("set_child_long_absence", { p_child_id: "child-1", p_is_long_term_absent: false });
    await loadChildLongAbsenceStatesWithClient(client, "child-1");
    expect(rpc).toHaveBeenLastCalledWith("get_child_long_absence_states", { p_child_id: "child-1" }, { get: true });
  });

  it("rejects AWANA before any request and never exposes database errors", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "private database detail" } });
    const client = { rpc } as unknown as Parameters<typeof setChildLongAbsenceWithClient>[0];
    expect((await setChildLongAbsenceWithClient(client, "child-1", true, "awana")).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
    const result = await setChildLongAbsenceWithClient(client, "child-1", true);
    expect(result.ok).toBe(false);
    expect(result.message).not.toContain("private database detail");
  });

  it.each([[], [{ ...state, child_id: "other-child" }], [{ ...state, consecutive_absence_weeks: -1 }], [{ ...state, is_long_term_absent: "false" }]].map((data) => ({ data })))("does not report success for a missing or malformed response: %j", async ({ data }) => {
    const rpc = vi.fn().mockResolvedValue({ data, error: null });
    const client = { rpc } as unknown as Parameters<typeof setChildLongAbsenceWithClient>[0];
    expect((await setChildLongAbsenceWithClient(client, "child-1", false)).ok).toBe(false);
  });

  it("management saves preserve remote attendance and never write computed/manual absence fields", async () => {
    const { client, mutations } = createSupabaseClientMock();
    const store: FamilyOpenStore = {
      version: 1, teachers: [], classes: [], attendanceMemos: [],
      children: [{ id: "child-1", name: "김새싹", classId: "", isActive: true, isInactive: true, isLongTermAbsent: true, consecutiveAbsenceWeeks: 8 }],
      attendanceByDate: { "2026-09-06": { sessionDate: "2026-09-06", records: { "child-1": { status: "present", qtCompleted: false } }, note: "", savedAt: "" } },
    };
    expect((await saveFamilyOpenStoreWithClient(client, store)).ok).toBe(true);
    expect(mutations.filter((mutation) => mutation.table === "attendance_records" || mutation.table === "attendance_sessions")).toEqual([]);
    const payload = mutations.find((mutation) => mutation.table === "children" && mutation.operation === "upsert")?.value;
    expect(JSON.stringify(payload)).not.toMatch(/is_inactive|isInactive|long_absence|isLongTermAbsent|consecutiveAbsenceWeeks/);
  });
});


describe("inactive child persistence", () => {
  it.each([true, false])("saves only the dedicated state and validates the returned child: %s", async (checked) => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ child_id: "child-1", is_inactive: checked }], error: null });
    const client = { rpc } as unknown as Parameters<typeof setChildInactiveWithClient>[0];
    expect(await setChildInactiveWithClient(client, "child-1", checked)).toEqual({ ok: true, message: "", isInactive: checked });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("set_child_inactive", { p_child_id: "child-1", p_is_inactive: checked });
  });

  it("rejects AWANA, blank IDs and invalid values before making requests", async () => {
    const rpc = vi.fn();
    const client = { rpc } as unknown as Parameters<typeof setChildInactiveWithClient>[0];
    expect((await setChildInactiveWithClient(client, "child-1", true, "awana")).ok).toBe(false);
    expect((await setChildInactiveWithClient(client, " ", true)).ok).toBe(false);
    expect((await setChildInactiveWithClient(client, "child-1", null as unknown as boolean)).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([null, [], [{ child_id: "other", is_inactive: true }], [{ child_id: "child-1", is_inactive: "true" }]].map((data) => ({ data })))("rejects missing or invalid responses: %j", async ({ data }) => {
    const rpc = vi.fn().mockResolvedValue({ data, error: null });
    const client = { rpc } as unknown as Parameters<typeof setChildInactiveWithClient>[0];
    expect((await setChildInactiveWithClient(client, "child-1", true)).ok).toBe(false);
  });

  it("does not expose raw database details on failure", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "private database detail" } });
    const client = { rpc } as unknown as Parameters<typeof setChildInactiveWithClient>[0];
    const result = await setChildInactiveWithClient(client, "child-1", true);
    expect(result.ok).toBe(false);
    expect(result.message).not.toContain("private database detail");
  });
});
