// Runs every migration in an in-process Postgres and checks that two languages
// stay apart. No Supabase project needed; auth is the few pieces the
// migrations touch.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

const ME = "11111111-1111-1111-1111-111111111111";
const DANIEL = "22222222-2222-2222-2222-222222222222";
const dir = join(import.meta.dirname, "..", "..", "supabase", "migrations");
let db: PGlite;

/** Runs as a signed-in user through the authenticated role, the way the API does. */
async function as<T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [user]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}
const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const item = (text: string, newName: string) => JSON.stringify({ kind: "word", text, meaning: `${text} (en)`, newName });
const set = (key: string, texts: string[], title = key) => ({
  key,
  title,
  items: texts.map((text) => ({ kind: "word", text, meaning: "m", newName: title })),
});

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
  `);
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files.filter((f) => f < "0013")) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.exec(`
    insert into auth.users values ('${ME}', 'student@example.com'), ('${DANIEL}', 'tutor@example.com');
    update public.profiles set is_tutor = true, display_name = 'Daniel' where id = '${DANIEL}';
    insert into public.tutor_links (tutor_id, student_id, invite_email, status) values ('${DANIEL}', '${ME}', 'student@example.com', 'active');
  `);
  // Something from before there were languages.
  await as(ME, "select public.add_item($1)", [item("rojo", "Colors")]);
  for (const f of files.filter((f) => f >= "0013")) await db.exec(readFileSync(join(dir, f), "utf8"));
}, 60_000);

describe("languages", () => {
  it("marks everything that existed before as Spanish", async () => {
    expect(await rows("select text, language from public.items")).toEqual([{ text: "rojo", language: "es" }]);
    expect(await rows("select language from public.topics")).toEqual([{ language: "es" }]);
  });

  it("adds by hand in the language being studied, with its own topic of the same name", async () => {
    await as(ME, "update public.profiles set language = 'pt' where id = $1", [ME]);
    await as(ME, "select public.add_item($1)", [item("vermelho", "Colors")]);
    expect(await rows("select text, language from public.items order by text")).toEqual([
      { text: "rojo", language: "es" },
      { text: "vermelho", language: "pt" },
    ]);
    expect(await rows("select language from public.topics where name = 'Colors' order by language")).toEqual([{ language: "es" }, { language: "pt" }]);
  });

  it("keeps a tutor's lesson Spanish while the student is studying Portuguese", async () => {
    const [up] = await as<{ id: string; language: string }>(
      DANIEL,
      "insert into public.uploads (student_id, uploader_id, content_hash, extract_version, language) values ($1, $2, 'h', '1', 'pt') returning id, language",
      [ME, DANIEL],
    );
    expect(up.language).toBe("es");
    await as(DANIEL, "select public.publish_upload($1, $2, null)", [up.id, `[${item("azul", "Colors")}]`]);
    expect(await rows("select language from public.items where text = 'azul'")).toEqual([{ language: "es" }]);
    expect(await rows("select language, source from public.lessons")).toEqual([{ language: "es", source: "tutor" }]);
  });

  it("uses the studied language for the student's own upload", async () => {
    const [up] = await as<{ id: string; language: string }>(
      ME,
      "insert into public.uploads (student_id, uploader_id, content_hash, extract_version) values ($1, $1, 'h2', '1') returning id, language",
      [ME],
    );
    expect(up.language).toBe("pt");
  });

  it("keeps the language a student's own upload was read in, even after a switch", async () => {
    const [up] = await as<{ id: string; language: string }>(
      ME,
      "insert into public.uploads (student_id, uploader_id, content_hash, extract_version, language) values ($1, $1, 'h3', '1', 'es') returning id, language",
      [ME],
    );
    expect(up.language).toBe("es");
  });

  it("adds by hand in the language the page was in", async () => {
    await as(ME, "select public.add_item($1, 'es')", [item("perro", "Animals")]);
    expect(await rows("select i.language, t.language as topic from public.items i join public.topics t on t.id = i.topic_id where i.text = 'perro'")).toEqual([
      { language: "es", topic: "es" },
    ]);
    await expect(as(ME, "select public.add_item($1, 'fr')", [item("chien", "Animals")])).rejects.toThrow("bad_language");
  });

  it("counts every spoken turn as activity", async () => {
    const [s] = await as<{ id: string }>(ME, "select public.start_session('voice') as id");
    await db.query("update public.sessions set started_at = now() - interval '20 minutes', spoke_at = now() - interval '9 minutes' where id = $1", [s.id]);
    await as(ME, "select public.mark_spoke($1)", [s.id]);
    const [row] = await rows<{ fresh: boolean }>("select spoke_at > now() - interval '1 minute' as fresh from public.sessions where id = $1", [s.id]);
    expect(row.fresh).toBe(true);
  });

  it("refuses to move an item, or merge a topic, across languages", async () => {
    const [es] = await rows<{ id: string }>("select id from public.topics where language = 'es' and name = 'Colors'");
    const [pt] = await rows<{ id: string }>("select id from public.topics where language = 'pt' and name = 'Colors'");
    const [it_] = await rows<{ id: string }>("select id from public.items where text = 'vermelho'");
    await expect(as(ME, "select public.update_item($1, $2)", [it_.id, JSON.stringify({ topicId: es.id })])).rejects.toThrow("topic_not_found");
    await expect(as(ME, "select public.merge_topics($1, $2)", [pt.id, es.id])).rejects.toThrow("topic_not_found");
    await as(ME, "select public.update_item($1, $2)", [it_.id, JSON.stringify({ meaning: "red", topicId: pt.id })]);
    expect(await rows("select meaning, language from public.items where text = 'vermelho'")).toEqual([{ meaning: "red", language: "pt" }]);
  });

  it("does not let the student change a link's language", async () => {
    await expect(as(ME, "update public.tutor_links set language = 'pt'")).rejects.toThrow("a link can only be ended");
  });

  it("refuses a language the app does not have", async () => {
    await expect(as(ME, "update public.profiles set language = 'fr' where id = $1", [ME])).rejects.toThrow("profiles_language_check");
  });
});

describe("add_sets", () => {
  const count = async () => (await rows<{ n: number }>("select count(*)::int as n from public.items where import_key like 'pt:%'"))[0].n;

  it("adds each set as a titled letter, the first one newest", async () => {
    const [r] = await as<{ n: number }>(ME, "select public.add_sets('pt', $1) as n", [JSON.stringify([set("a", ["oi", "tchau"], "Greetings"), set("b", ["pão"], "Food")])]);
    expect(r.n).toBe(3);
    expect(await rows("select title, language, source from public.lessons where title is not null order by published_at desc")).toEqual([
      { title: "Greetings", language: "pt", source: "import" },
      { title: "Food", language: "pt", source: "import" },
    ]);
  });

  it("adds nothing the second time, even for a removed item", async () => {
    const [oi] = await rows<{ id: string }>("select id from public.items where text = 'oi'");
    await as(ME, "select public.remove_item($1)", [oi.id]);
    const [r] = await as<{ n: number }>(ME, "select public.add_sets('pt', $1) as n", [JSON.stringify([set("a", ["oi", "tchau"], "Greetings")])]);
    expect(r.n).toBe(0);
    expect(await count()).toBe(3);
  });

  it("lets a set grow", async () => {
    const [r] = await as<{ n: number }>(ME, "select public.add_sets('pt', $1) as n", [JSON.stringify([set("a", ["oi", "tchau", "até logo"], "Greetings")])]);
    expect(r.n).toBe(1);
  });

  it("writes nothing when any item is unusable", async () => {
    const before = await count();
    const bad = [set("c", ["bom"]), { key: "d", title: "d", items: [{ kind: "word", text: "", meaning: "x", newName: "d" }] }];
    await expect(as(ME, "select public.add_sets('pt', $1)", [JSON.stringify(bad)])).rejects.toThrow("bad_item");
    expect(await count()).toBe(before);
  });

  it("needs someone signed in", async () => {
    await expect(as("", "select public.add_sets('pt', $1)", [JSON.stringify([set("z", ["z"])])])).rejects.toThrow("not_signed_in");
  });

  it("removes cleanly with the account", async () => {
    await db.exec(`begin; delete from auth.users where id = '${DANIEL}'; delete from auth.users where id = '${ME}';`);
    expect(await rows("select 1 from public.items")).toEqual([]);
    await db.exec("rollback");
  });
});
