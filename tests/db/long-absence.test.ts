import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
    sql("create role anon noinherit; create role authenticated noinherit; create role untrusted noinherit; create schema extensions; grant usage on schema public to anon, authenticated, untrusted;");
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
  it("keeps inactive status independent and backfills only missing elementary registration dates", () => {
    const backfill = readFileSync(join(process.cwd(), "supabase", "migrations", "20260909000300_elementary_registration_backfill.sql"), "utf8");
    const testSql = readFileSync(join(process.cwd(), "tests", "db", "child-inactive.sql"), "utf8")
      .replace("-- APPLY_REGISTRATION_BACKFILL_MIGRATION", backfill);
    expect(sql(testSql)).toContain("INACTIVE_SQL_TESTS_PASSED");
  }, 30_000);
});