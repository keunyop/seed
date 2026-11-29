import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
import { GET, POST, PUT } from "../../app/api/quiz/route";
import { parseQuiz } from "../../lib/quiz/parser";
import { EXAMPLE_EN, EXAMPLE_KO } from "../../lib/quiz/example";

const executable = (name: string) => process.platform === "win32" ? name + ".exe" : name;
const candidates = [
  process.env.TEST_POSTGRES_BIN,
  ...(process.platform === "win32"
    ? [18, 17, 16, 15].map((version) => "C:/Program Files/PostgreSQL/" + version + "/bin")
    : ["/usr/lib/postgresql/18/bin", "/usr/lib/postgresql/17/bin", "/usr/lib/postgresql/16/bin", "/usr/lib/postgresql/15/bin", "/usr/local/bin"]),
].filter((candidate): candidate is string => Boolean(candidate));
const postgresBin = candidates.find((candidate) =>
  ["initdb", "pg_ctl", "psql"].every((name) => existsSync(join(candidate, executable(name)))),
);

// Never connect to a configured app database: this test creates its own cluster.
describe.skipIf(!postgresBin)("child attendance statuses on an isolated PostgreSQL database", () => {
  const temporaryParent = resolve(process.cwd(), "tmp");
  let temporaryRoot = "";

  function run(name: string, args: string[], input?: string) {
    const result = spawnSync(join(postgresBin!, executable(name)), args, {
      encoding: "utf8",
      windowsHide: true,
      stdio: name === "pg_ctl" && args.includes("start") ? "ignore" : "pipe",
      timeout: name === "initdb" ? 90_000 : 30_000,
      input,
      env: { ...process.env, PGCLIENTENCODING: "UTF8" },
    });
    if (result.error || result.status !== 0) {
      throw new Error(name + " failed: " + String(result.error ?? "") + "\n" + result.stdout + "\n" + result.stderr);
    }
    return (result.stdout ?? "") + (result.stderr ?? "");
  }

  function sql(input: string) {
    return run("psql", [
      "-X", "-q", "-v", "ON_ERROR_STOP=1",
      "-h", "127.0.0.1", "-p", "55432", "-U", "seed_long_absence_test", "-d", "postgres",
    ], input);
  }

  function concurrentSql(input: string) {
    return new Promise<string>((resolveOutput, reject) => {
      const child = spawn(join(postgresBin!, executable("psql")), [
        "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", "55432", "-U", "seed_long_absence_test", "-d", "postgres",
      ], { windowsHide: true, env: { ...process.env, PGCLIENTENCODING: "UTF8" } });
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      let output = "";
      child.stdout.on("data", (data) => { output += data.toString(); });
      child.stderr.on("data", (data) => { output += data.toString(); });
      child.on("error", reject);
      child.on("exit", (code) => code === 0 ? resolveOutput(output) : reject(new Error(output)));
      child.stdin.end(input);
    });
  }

  beforeAll(() => {
    mkdirSync(temporaryParent, { recursive: true });
    temporaryRoot = mkdtempSync(join(temporaryParent, "long-absence-db-"));
    run("initdb", [
      "-D", join(temporaryRoot, "data"),
      "--username=seed_long_absence_test", "--auth-local=trust", "--auth-host=trust",
      "--encoding=UTF8", "--no-locale", "--no-sync",
    ]);
    run("pg_ctl", [
      "-D", join(temporaryRoot, "data"), "-l", join(temporaryRoot, "postgres.log"),
      "-o", "-h 127.0.0.1 -p 55432 -F", "-w", "-t", "20", "start",
    ]);
    sql("create role anon noinherit; create role authenticated noinherit; create role untrusted noinherit; create role service_role noinherit bypassrls; create schema extensions; grant usage on schema public to anon, authenticated, untrusted;");
    sql("create table public.quizeey_isolation_probe (value text); insert into public.quizeey_isolation_probe values ('unchanged'); alter table public.quizeey_isolation_probe enable row level security; create function public.quizeey_isolation_probe_fn() returns integer language sql as 'select 42';");
    const migrationRoot = join(process.cwd(), "supabase", "migrations");
    for (const name of readdirSync(migrationRoot).filter((file) => file.endsWith(".sql")).sort()) {
      sql(readFileSync(join(migrationRoot, name), "utf8"));
    }
  }, 120_000);

  afterAll(() => {
    if (temporaryRoot && existsSync(join(temporaryRoot, "data", "postmaster.pid"))) {
      run("pg_ctl", ["-D", join(temporaryRoot, "data"), "-m", "fast", "-w", "-t", "20", "stop"]);
    }
    if (temporaryRoot && existsSync(temporaryRoot)) {
      // Check the absolute target before removing only the cluster we created.
      const actualRoot = realpathSync(temporaryRoot);
      if (dirname(actualRoot) !== realpathSync(temporaryParent) ||
          !actualRoot.slice(dirname(actualRoot).length + 1).startsWith("long-absence-db-")) {
        throw new Error("Refusing to remove a directory outside the isolated test workspace.");
      }
      if (process.platform === "win32") {
        // Native cleanup avoids a Node 26 rmSync crash on PostgreSQL directories.
        const cleanup = spawnSync("powershell.exe", [
          "-NoProfile", "-NonInteractive", "-Command",
          "Remove-Item -LiteralPath $env:SEED_ABSENCE_TEST_DIRECTORY -Recurse -Force",
        ], {
          encoding: "utf8",
          windowsHide: true,
          timeout: 30_000,
          env: { ...process.env, SEED_ABSENCE_TEST_DIRECTORY: actualRoot },
        });
        if (cleanup.error || cleanup.status !== 0) {
          throw new Error("Test database cleanup failed: " + (cleanup.stderr ?? String(cleanup.error)));
        }
      } else {
        rmSync(actualRoot, { recursive: true, force: true });
      }
    }
  }, 30_000);

  it("applies every migration and verifies streaks, manual changes, attendance triggers and RLS", () => {
    const output = sql(readFileSync(join(process.cwd(), "tests", "db", "long-absence.sql"), "utf8"));
    expect(output).toContain("LONG_ABSENCE_SQL_TESTS_PASSED");
  }, 30_000);

  it("isolates the shared Seed schema, preserves existing public objects and enforces RLS", () => {
    expect(sql(readFileSync(join(process.cwd(), "tests", "db", "seed-schema.sql"), "utf8")))
      .toContain("SEED_SCHEMA_ISOLATION_PASSED");
  }, 30_000);
  it("runs quiz state transitions and candidate exclusions without changing attendance", () => {
    expect(sql(readFileSync(join(process.cwd(), "tests", "db", "qt-quiz.sql"), "utf8")))
      .toContain("QT_QUIZ_SQL_TESTS_PASSED");
  }, 30_000);
  it("lists scoped quizzes and resets finished/in-progress history without changing questions or attendance", () => {
    expect(sql(readFileSync(join(process.cwd(), "tests", "db", "qt-library.sql"), "utf8")))
      .toContain("QT_LIBRARY_SQL_TESTS_PASSED");
  }, 30_000);
  it("persists participation, rejects ineligible IDs and only excludes actual previous winners", () => {
    expect(sql(readFileSync(join(process.cwd(), "tests", "db", "qt-participants.sql"), "utf8"))).toContain("QT_PARTICIPANTS_PASSED");
  }, 30_000);
  it("serializes real simultaneous tabs and saves the bilingual example verbatim", async () => {
    const questions = parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions;
    sql(`insert into seed.organizations(id,slug,name) values ('00000000-0000-0000-0000-000000000001','race','Race');
      insert into seed.teachers(id,organization_id,name) values('race-teacher','00000000-0000-0000-0000-000000000001','Teacher');
      insert into seed.classes(id,organization_id,name) values('race-class','00000000-0000-0000-0000-000000000001','1학년');
      insert into seed.children(id,organization_id,class_id,name,registered_at) select 'race-'||n,'00000000-0000-0000-0000-000000000001','race-class','Synthetic',current_date from generate_series(1,20)n;
      set role service_role;
      select seed.qt_save('2026-11-29','race-teacher',0,$quiz$${JSON.stringify(questions)}$quiz$::jsonb);
      select seed.qt_set_roster('2026-11-29','race-teacher',1,array(select child_id from seed.qt_roster_rows((select id from seed.qt_quizzes where service_date='2026-11-29'))));
      select seed.qt_command('2026-11-29','race-teacher',2,'start');`);
    const draw = "begin; set role service_role; select seed.qt_command('2026-11-29','race-teacher',3,'draw'); select pg_sleep(0.2); commit;";
    const draws = await Promise.all([concurrentSql(draw), concurrentSql(draw)]);
    const drawResults = draws.map((output) => JSON.parse(output.split("\n").find((line) => line.startsWith("{"))!));
    expect(drawResults[0].presenter.id).toBe(drawResults[1].presenter.id);
    expect(drawResults[0].draw.id).toBe(drawResults[1].draw.id);
    expect(drawResults.filter((result) => result.conflict)).toHaveLength(1);
    const answer = "set role service_role; select seed.qt_command('2026-11-29','race-teacher',4,'answer',2);";
    const answers = await Promise.all([concurrentSql(answer), concurrentSql(answer)]);
    expect(answers.filter((output) => output.includes('"conflict": true'))).toHaveLength(1);
    expect(sql("select count(*) as exactly_one_correct from seed.qt_draws where outcome='correct';")).toMatch(/exactly_one_correct[\s\S]*1/);
    const saved = await concurrentSql("set role service_role; select seed.qt_read('2026-11-29','race-teacher',true);");
    expect(JSON.parse(saved.trim()).questions).toEqual(questions);
    // One complete fourteen-effect bag, followed by its boundary. Absence redraws
    // consume the same persisted sequence as ordinary draws.
    sql(`set role service_role; select seed.qt_save('2026-12-06','race-teacher',0,$quiz$${JSON.stringify(questions)}$quiz$::jsonb);`);
    const rosterSave = "begin; set role service_role; select seed.qt_set_roster('2026-12-06','race-teacher',1,array(select child_id from seed.qt_roster_rows((select id from seed.qt_quizzes where service_date='2026-12-06')) where reason is null)); select pg_sleep(0.1); commit;";
    const rosterResults = await Promise.allSettled([concurrentSql(rosterSave), concurrentSql(rosterSave)]);
    expect(rosterResults.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(rosterResults.filter(r => r.status === "rejected")).toHaveLength(1);
    sql("set role service_role; select seed.qt_command('2026-12-06','race-teacher',2,'start');");
    const effects: string[] = [];
    let revision = 3;
    for (let i = 0; i < 15; i++) {
      const result = JSON.parse((await concurrentSql(`set role service_role; select seed.qt_command('2026-12-06','race-teacher',${revision},'${i === 0 ? "draw" : "absent"}');`)).trim());
      effects.push(result.draw.effect); revision = result.revision;
    }
    expect(new Set(effects.slice(0, 14)).size).toBe(14);
    expect(effects[14]).not.toBe(effects[13]);
    const reset = `set role service_role; select seed.qt_reset('2026-12-06','race-teacher',${revision});`;
    const resets = await Promise.allSettled([concurrentSql(reset), concurrentSql(reset)]);
    expect(resets.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(resets.filter((result) => result.status === "rejected")).toHaveLength(1);
    const resetView = JSON.parse((resets.find((result) => result.status === "fulfilled") as PromiseFulfilledResult<string>).value.trim());
    expect(resetView.stage).toBe("draft");
    expect(resetView.revision).toBe(revision + 1);
    expect(resetView.questions).toEqual(questions);
    expect(JSON.parse((await concurrentSql(`set role service_role; select seed.qt_command('2026-12-06','race-teacher',${revision},'answer',2);`)).trim()).conflict).toBe(true);
    sql("delete from seed.qt_draws; delete from seed.qt_quizzes; delete from seed.children where id like 'race-%'; delete from seed.classes where id='race-class'; delete from seed.teachers where id='race-teacher'; delete from seed.organizations where slug='race';");
  }, 30_000);
  it("connects passwordless HTTP handlers and Supabase RPC payloads to real quiz transactions", async () => {
    // Only the HTTP transport is adapted: real route, selection validation,
    // Supabase client, schema and SQL functions. No production connection.
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-public");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.stubEnv("SUPABASE_SECRET_KEY", "local-server-only");
    const quote = (value: unknown) => value === undefined || value === null ? "null" : `'${String(value).replaceAll("'", "''")}'`;
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.origin).toBe("http://127.0.0.1:1");
      expect(new Headers(init?.headers).get("content-profile")).toBe("seed");
      const p = JSON.parse(String(init?.body));
      const name = url.pathname.split("/").pop();
      expect(["qt_read", "qt_save", "qt_command", "qt_list", "qt_reset", "qt_roster", "qt_set_roster"]).toContain(name);
      const args = name === "qt_list" ? [quote(p.p_teacher)] : [quote(p.p_date), quote(p.p_teacher)];
      if (name === "qt_read") args.push(quote(p.p_edit));
      if (name === "qt_save") args.push(quote(p.p_revision), quote(JSON.stringify(p.p_questions)));
      if (name === "qt_command") args.push(quote(p.p_revision), quote(p.p_action), quote(p.p_choice));
      if (name === "qt_reset") args.push(quote(p.p_revision));
      if (name === "qt_set_roster") args.push(quote(p.p_revision), `array[${p.p_ids.map(quote).join(",")}]::text[]`);
      try {
        const output = await concurrentSql(`set role service_role; select seed.${name}(${args.join(",")});`);
        return Response.json(JSON.parse(output.trim()));
      } catch (error) {
        if (!String(error).includes("QUIZ_FORBIDDEN")) throw error;
        return Response.json({ code: "42501", message: "QUIZ_FORBIDDEN" }, { status: 403 });
      }
    });
    sql(`insert into seed.organizations(id,slug,name) values ('00000000-0000-0000-0000-000000000001','http-test','HTTP Test');
      insert into seed.teachers(id,organization_id,name) values('http-teacher','00000000-0000-0000-0000-000000000001','Teacher');
      insert into seed.classes(id,organization_id,name) values('http-lower','00000000-0000-0000-0000-000000000001','1학년'),('http-upper','00000000-0000-0000-0000-000000000001','4학년');
      insert into seed.children(id,organization_id,class_id,name,registered_at) select 'http-'||n,'00000000-0000-0000-0000-000000000001',case when n<3 then 'http-lower' else 'http-upper' end,'Synthetic',current_date from generate_series(1,4)n;`);
    const headers = { origin: "http://localhost:3000", "x-seed-teacher-id": "http-teacher", "content-type": "application/json" };
    const read = (mode: string, teacher = "http-teacher") => GET(new NextRequest(`http://localhost:3000/api/quiz?date=2026-11-29&mode=${mode}`, { headers: { ...headers, "x-seed-teacher-id": teacher } }));
    const request = (method: string, body: unknown) => new NextRequest("http://localhost:3000/api/quiz", { method, headers, body: JSON.stringify(body) });
    try {
      expect((await read("edit", "unknown-teacher")).status).toBe(403);
      const questions = parseQuiz(EXAMPLE_KO, EXAMPLE_EN).questions;
      const saved = await PUT(request("PUT", { date: "2026-11-29", revision: 0, questions }));
      expect(saved.status).toBe(200);
      expect((await (await read("edit")).json()).questions).toEqual(questions);
      let state = await saved.json();
      const act = async (action: string, choice?: number) => {
        const result = await POST(request("POST", { date: "2026-11-29", revision: state.revision, action, choice }));
        expect(result.status).toBe(200);
        state = await result.json();
      };
      const roster = await (await read("participants")).json();
      expect(roster.children).toHaveLength(4);
      const prepared = await POST(request("POST", { date: "2026-11-29", revision: state.revision, action: "participants", ids: roster.children.map((c: { id: string }) => c.id) }));
      expect(prepared.status).toBe(200);
      state = await prepared.json();
      await act("start");
      for (const answer of [2, 3, 1, 2]) {
        await act("draw");
        const resumed = await (await read("play")).json();
        expect(resumed.presenter.id).toBe(state.presenter.id);
        expect(resumed.solution).toBeUndefined();
        expect(resumed.question.ko.answer).toBeUndefined();
        await act("answer", answer);
        expect(state.correct).toBe(true);
        await act(state.position === 4 ? "finish" : "next");
      }
      expect(state.stage).toBe("finished");
      const library = await (await read("list")).json();
      expect(library).toHaveLength(1);
      expect(library[0]).toMatchObject({ date: "2026-11-29", stage: "finished", position: 4 });
      expect(library[0].questions).toBeUndefined();
      await act("reset");
      expect(state.stage).toBe("draft");
      expect(state.questions).toEqual(questions);
      expect((await (await read("play")).json()).position).toBe(1);
    } finally {
      vi.unstubAllGlobals(); vi.unstubAllEnvs();
      sql("delete from seed.qt_draws; delete from seed.qt_quizzes; delete from seed.children where id like 'http-%'; delete from seed.classes where id like 'http-%'; delete from seed.teachers where id='http-teacher'; delete from seed.organizations where slug='http-test';");
    }
  }, 30_000);
  it("keeps inactive status independent and backfills only missing elementary registration dates", () => {
    const backfill = readFileSync(join(process.cwd(), "supabase", "migrations", "20260909000300_elementary_registration_backfill.sql"), "utf8");
    const testSql = readFileSync(join(process.cwd(), "tests", "db", "child-inactive.sql"), "utf8")
      .replace("-- APPLY_REGISTRATION_BACKFILL_MIGRATION", backfill);
    expect(sql(testSql)).toContain("INACTIVE_SQL_TESTS_PASSED");
  }, 30_000);
});
