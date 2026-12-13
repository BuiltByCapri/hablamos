import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerClient, requireUser } from "../../../lib/supabase/server";
import { asLang } from "../../../lib/language";
import { audioPath, lessonByNumber, lessonSet } from "../../../lib/portuguese/lessons";
import { addLessonWordsForm } from "../../actions";
import { AppFoot, AppNav } from "../../../components/AppNav";
import { Credit } from "../../../components/Credit";
import { Dialog } from "../../../components/Dialog";
import { Flash } from "../../../components/Flash";
import { Say, VoiceProvider } from "../../../components/Say";

type Params = Promise<{ n: string }>;
type Search = Promise<{ notice?: string; error?: string }>;

export default async function LessonPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { n } = await params;
  const { notice, error } = await searchParams;
  const lesson = /^\d+$/.test(n) ? lessonByNumber(Number(n)) : null;
  if (!lesson) notFound();
  const { user, profile } = await requireUser(`/lessons/${lesson.n}`);
  if (asLang(profile.language) !== "pt") redirect("/flashcards");

  const { data: added, error: addedError } = await getServerClient()
    .from("lessons")
    .select("id")
    .eq("student_id", user.id)
    .eq("import_key", `pt:${lessonSet(lesson).key}`)
    .maybeSingle();
  if (addedError) throw new Error(`lesson read failed: ${addedError.message}`);
  const next = lessonByNumber(lesson.n + 1);

  return (
    <VoiceProvider accent="pt-BR" voice={null}>
      <main className="page">
        <AppNav tutor={profile.is_tutor} />
        <Link href="/lessons" className="back">
          Listening
        </Link>
        <h1 className="title">{lesson.title}</h1>
        <Flash notice={notice} error={error} />

        <section className="sheet ref" aria-labelledby="listen-h">
          <h2 id="listen-h">1. Listen</h2>
          <p>The hosts explain in English. The conversation itself is in Portuguese, first slowly, then at full speed.</p>
          <audio controls preload="none" src={audioPath(lesson.n)} className="player">
            <a href={audioPath(lesson.n)}>Download the recording</a>
          </audio>
          <h3>Listen for: {lesson.sound}</h3>
          <p className="note">{lesson.soundNote}</p>
          <ul className="ref-chips">
            {lesson.soundWords.map((w) => (
              <li key={w}>
                <Say text={w} />
              </li>
            ))}
          </ul>
        </section>

        <section className="sheet ref" aria-labelledby="say-h">
          <h2 id="say-h">2. Say it back</h2>
          <p>Tap a line to hear it, then say it yourself.</p>
          <Dialog lines={lesson.lines} />
          <h3>In Brazil</h3>
          <p className="note">{lesson.brazil}</p>
        </section>

        <section className="sheet ref" aria-labelledby="words-h">
          <h2 id="words-h">3. Keep the words</h2>
          <ul className="ref-lines">
            {lesson.words.map(([pt, en]) => (
              <li key={pt}>
                <Say text={pt} />
                <span className="en">{en}</span>
              </li>
            ))}
          </ul>
          {added ? (
            <p className="note">
              These are in your cards. <Link href={`/quiz?letter=${added.id}`}>Quiz me on them</Link>
            </p>
          ) : (
            <form action={addLessonWordsForm.bind(null, lesson.n)}>
              <button type="submit" className="inked">
                Add these to my cards
              </button>
            </form>
          )}
        </section>

        <Link href={`/practice?lesson=${lesson.n}`} className="btn primary wide">
          4. Talk about it on a call
        </Link>
        {next && (
          <p className="newhere">
            Next: <Link href={`/lessons/${next.n}`}>{next.title}</Link>
          </p>
        )}
        <Credit />
        <AppFoot />
      </main>
    </VoiceProvider>
  );
}
