// The tutor's lessons: what she has finished and what she missed, kept per
// language, written only through finish_course_lesson.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const ME = "11111111-1111-1111-1111-111111111111";
const OTHER = "33333333-3333-3333-3333-333333333333";
const dir = join(import.meta.dirname, "..", "..", "supabase", "migrations");
let db: PGlite;

async function as<T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [user]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}
const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const finish = (user: string, lang: string, n: number, missed: unknown) =>
  as(user, "select public.finish_course_lesson($1, $2, $3)", [lang, n, JSON.stringify(missed)]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
  `);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.exec(`insert into auth.users values ('${ME}', 'me@example.com'), ('${OTHER}', 'other@example.com');`);
}, 60_000);

describe("course progress", () => {
  it("records a finished lesson with what she missed", async () => {
    await finish(ME, "pt", 1, ["prazer"]);
    expect(await as(ME, "select language, lesson, missed from public.course_progress")).toEqual([
      { language: "pt", lesson: 1, missed: ["prazer"] },
    ]);
  });

  it("takes the latest try when a lesson is done again", async () => {
    await db.query("update public.course_progress set finished_at = now() - interval '1 day'");
    await finish(ME, "pt", 1, []);
    const [r] = await rows<{ missed: string[]; fresh: boolean }>(
      "select missed, finished_at > now() - interval '1 minute' as fresh from public.course_progress where lesson = 1",
    );
    expect(r).toEqual({ missed: [], fresh: true });
  });

  it("shows each student only her own", async () => {
    await finish(OTHER, "pt", 2, []);
    expect(await as(ME, "select lesson from public.course_progress")).toEqual([{ lesson: 1 }]);
    expect(await as(OTHER, "select lesson from public.course_progress")).toEqual([{ lesson: 2 }]);
  });

  it("cannot be written to directly", async () => {
    await expect(as(ME, `insert into public.course_progress (student_id, language, lesson) values ('${ME}', 'pt', 9)`)).rejects.toThrow();
    await expect(as(ME, "update public.course_progress set missed = '[]'")).rejects.toThrow();
    await expect(as(ME, "delete from public.course_progress")).rejects.toThrow();
  });

  it("refuses what it can't use", async () => {
    await expect(finish(ME, "fr", 3, [])).rejects.toThrow("bad_language");
    await expect(finish(ME, "pt", 0, [])).rejects.toThrow("bad_lesson");
    await expect(finish(ME, "pt", 3, "prazer")).rejects.toThrow("bad_missed");
    await expect(finish(ME, "pt", 3, Array(21).fill("x"))).rejects.toThrow("bad_missed");
    await expect(finish(ME, "pt", 3, [42])).rejects.toThrow("bad_missed");
    await expect(finish(ME, "pt", 3, ["x".repeat(201)])).rejects.toThrow("bad_missed");
    await expect(finish("", "pt", 3, [])).rejects.toThrow("not_signed_in");
  });

  it("goes with the account", async () => {
    await db.exec(`begin; delete from auth.users where id = '${ME}';`);
    expect(await rows("select lesson from public.course_progress")).toEqual([{ lesson: 2 }]);
    await db.exec("rollback");
  });
});
