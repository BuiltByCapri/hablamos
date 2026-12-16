// The cloud voice's daily character count, written only by the server.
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

describe("voice usage", () => {
  it("adds characters and returns the day's total", async () => {
    await rows("set role service_role");
    const a = await rows<{ t: number }>("select public.add_voice_chars($1, '2026-12-15', 120) as t", [ME]);
    const b = await rows<{ t: number }>("select public.add_voice_chars($1, '2026-12-15', 80) as t", [ME]);
    await rows("reset role");
    expect(a[0].t).toBe(120);
    expect(b[0].t).toBe(200);
  });

  it("is closed to students, who cannot count or read it", async () => {
    await expect(as(ME, "select public.add_voice_chars($1, '2026-12-15', 1)", [ME])).rejects.toThrow(/permission/);
    await expect(as(ME, "select * from public.voice_usage")).rejects.toThrow(/permission/);
  });

  it("refuses a negative count", async () => {
    await rows("set role service_role");
    await expect(rows("select public.add_voice_chars($1, '2026-12-16', -5)", [ME])).rejects.toThrow();
    await rows("reset role");
  });

  it("counts pronunciation checks separately from the voice's characters", async () => {
    await rows("set role service_role");
    const a = await rows<{ t: number }>("select public.add_pron_check($1, '2026-12-20') as t", [ME]);
    const b = await rows<{ t: number }>("select public.add_pron_check($1, '2026-12-20') as t", [ME]);
    const c = await rows<{ t: number }>("select public.add_voice_chars($1, '2026-12-20', 50) as t", [ME]);
    await rows("reset role");
    expect([a[0].t, b[0].t, c[0].t]).toEqual([1, 2, 50]);
  });

  it("keeps the check counter closed to students", async () => {
    await expect(as(ME, "select public.add_pron_check($1, '2026-12-20')", [ME])).rejects.toThrow(/permission/);
  });
});
