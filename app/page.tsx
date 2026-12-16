import Link from "next/link";
import { getServerClient, requireUser } from "../lib/supabase/server";
import { newItems } from "../lib/material";
import { asLang, LANGUAGES } from "../lib/language";
import { describeKinds, groupLetters, letterName, shortDay, type Letter as LetterData } from "../lib/letters";
import { nextLessonNumber, readProgress } from "../lib/course";
import { courseLesson, placeOf } from "../lib/portuguese/course";
import { setLanguageForm } from "./actions";
import { Flash } from "../components/Flash";
import { AppFoot, AppNav } from "../components/AppNav";
import { Letter } from "../components/Letter";

type Search = Promise<{ notice?: string; error?: string; letter?: string }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const { notice, error, letter: chosen } = await searchParams;
  const { user, profile } = await requireUser();
  const lang = asLang(profile.language);
  const hello = LANGUAGES[lang].hello;
  const db = getServerClient();

  const [lessonsRes, itemsRes, topicsRes, elsewhereRes] = await Promise.all([
    db.from("lessons").select("id, published_at, lesson_date, publisher_name, source, title").eq("student_id", user.id).eq("language", lang),
    db
      .from("items")
      .select("id, lesson_id, topic_id, deleted_at, kind, text, meaning, example, created_at")
      .eq("student_id", user.id)
      .eq("language", lang)
      .is("deleted_at", null)
      .order("created_at"),
    db.from("topics").select("id, name").eq("student_id", user.id).eq("language", lang).is("merged_into", null).order("name"),
    // A tutor's lesson lands in the language they teach, whichever is being studied now.
    db
      .from("lessons")
      .select("id, publisher_name, language, items(id)")
      .eq("student_id", user.id)
      .eq("source", "tutor")
      .neq("language", lang)
      .is("items.deleted_at", null)
      .order("published_at", { ascending: false })
      .limit(1),
  ]);

  // A failed read must not show as an empty or all-new home, so it throws.
  for (const r of [lessonsRes, itemsRes, topicsRes, elsewhereRes]) if (r.error) throw new Error(`home read failed: ${r.error.message}`);
  const lessons = lessonsRes.data ?? [];
  const items = itemsRes.data ?? [];
  const topics = topicsRes.data ?? [];

  // Studied means any session result at all, including "came up".
  async function unstudied<I extends { id: string }>(list: I[]): Promise<I[]> {
    const studied = new Set<string>();
    for (let n = 0; n < list.length; n += 100) {
      const { data: results, error: resultsError } = await db
        .from("session_results")
        .select("item_id")
        .in(
          "item_id",
          list.slice(n, n + 100).map((i) => i.id),
        );
      if (resultsError) throw new Error(`session results read failed: ${resultsError.message}`);
      for (const r of results ?? []) studied.add(r.item_id);
    }
    return list.filter((i) => !studied.has(i.id));
  }
  const fresh = await unstudied(newItems(items, lessons, new Set()));
  // Waiting until any of it has been studied.
  const elsewhere = elsewhereRes.data?.[0];
  const waiting =
    elsewhere && elsewhere.items.length > 0 && (await unstudied(elsewhere.items)).length === elsewhere.items.length ? elsewhere : null;
  const counts = new Map<string, number>();
  for (const i of items) counts.set(i.topic_id, (counts.get(i.topic_id) ?? 0) + 1);

  // Portuguese has the tutor's lessons, and the next one is offered first.
  // A failed read only hides the card; Letters itself must still open.
  const progress = lang === "pt" ? await readProgress(db, user.id).catch(() => null) : null;
  const today = progress ? courseLesson(nextLessonNumber(progress) ?? 0) : null;

  const letters = groupLetters(lessons, items);
  const name = profile.display_name?.trim() || null;

  // The open letter: one the student picked from the list, else the latest
  // lesson's unstudied items, else the latest letter in full.
  type Open = { letter: LetterData<(typeof items)[number]>; words: typeof items; fresh: boolean };
  let open: Open | null = null;
  const picked = chosen ? letters.find((l) => l.key === chosen) : undefined;
  if (picked) {
    open = { letter: picked, words: picked.items, fresh: false };
  } else if (fresh.length > 0) {
    const latest = letters.find((l) => l.key === fresh[0].lesson_id);
    if (latest) open = { letter: latest, words: fresh, fresh: true };
  } else if (letters[0]) {
    open = { letter: letters[0], words: letters[0].items, fresh: false };
    // Sets that came with the app are meant to be worked through, so after one the next is open.
    for (const l of letters) {
      if (!l.title) continue;
      const left = await unstudied(l.items.filter((i) => i.kind !== "grammar"));
      if (left.length > 0) {
        open = { letter: l, words: left, fresh: true };
        break;
      }
    }
  }
  // A set is one topic, so practicing it means that topic's cards.
  const practice = open?.letter.title ? `/flashcards?topic=${open.words[0].topic_id}` : open?.fresh ? "/flashcards?filter=new" : "/flashcards";
  const earlier = letters.filter((l) => l !== open?.letter);

  return (
    <main className="page">
      <AppNav tutor={profile.is_tutor} />
      <h1 className="sr-only">Letters</h1>
      <Flash notice={notice} error={error} />

      {waiting && (
        <form action={setLanguageForm} className="flash waiting-elsewhere">
          <input type="hidden" name="language" value={asLang(waiting.language)} />
          <span>
            {waiting.publisher_name || "Your tutor"} sent a {LANGUAGES[asLang(waiting.language)].name} lesson.
          </span>
          <button type="submit" className="link link-mono">
            Switch to {LANGUAGES[asLang(waiting.language)].name}
          </button>
        </form>
      )}

      {today && (
        <Link href={`/learn/${today.n}`} className="sheet today">
          <span className="from">Today&apos;s lesson with your tutor</span>
          <span className="today-title">
            {placeOf(today.n)}. {today.title}
          </span>
          <span className="today-go">Start</span>
        </Link>
      )}

      {open ? (
        <>
          <Letter letter={open.letter} words={open.words} name={name} lang={lang} />
          {topics.length > 0 && (
            <Link href={practice} className="btn primary wide">
              {open.fresh || open.letter.title ? "Practice these" : "Practice"}
            </Link>
          )}
        </>
      ) : (
        <article className="sheet letter">
          <p className="from">Nothing here yet</p>
          <p className="dear">{name ? `${hello} ${name},` : `${hello},`}</p>
          <p>
            When your tutor sends a lesson, it arrives here as a letter. You can also add your own notes or a photo of the
            board, and the words land here the same way.
          </p>
          <Link href="/add" className="btn primary wide">
            Add material
          </Link>
          <p>
            <Link href="/how">How Hablamos works</Link>
          </p>
        </article>
      )}

      {open && letters.length < 3 && (
        <p className="newhere">
          New here? <Link href="/how">How Hablamos works</Link>
        </p>
      )}

      {earlier.length > 0 && (
        <section className="list" aria-labelledby="earlier">
          <h2 id="earlier">{picked ? "Other letters" : "Earlier letters"}</h2>
          <ul>
            {earlier.map((l) => (
              <li key={l.key}>
                <Link href={`/?letter=${l.key}`}>
                  <span className="label">{letterName(l)}</span>
                  <span>
                    {shortDay(l.date)} · {describeKinds(l.items)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {topics.length > 0 && (
        <section className="list" aria-labelledby="by-topic">
          <h2 id="by-topic">By topic</h2>
          <ul>
            {topics.map((t) => (
              <li key={t.id}>
                <Link href={`/topics/${t.id}`}>
                  <span className="label">{t.name}</span>
                  <span aria-label={`${counts.get(t.id) ?? 0} items`}>{counts.get(t.id) ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AppFoot />
    </main>
  );
}
