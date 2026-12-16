import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerClient, requireUser } from "../../lib/supabase/server";
import { asLang } from "../../lib/language";
import { nextLessonNumber, readProgress } from "../../lib/course";
import { COURSE, courseLesson, placeOf } from "../../lib/portuguese/course";
import { AppFoot, AppNav } from "../../components/AppNav";
import { TutorTabs } from "../../components/TutorTabs";

// The tutor's lessons. Portuguese only for now, so anyone studying Spanish gets the call.
export default async function LearnPage() {
  const { user, profile } = await requireUser("/learn");
  if (asLang(profile.language) !== "pt") redirect("/practice");
  const progress = await readProgress(getServerClient(), user.id);
  const finished = new Set(progress.map((p) => p.lesson));
  const today = courseLesson(nextLessonNumber(progress) ?? 0);

  return (
    <main className="page">
      <AppNav tutor={profile.is_tutor} />
      <h1 className="sr-only">Tutor</h1>
      <TutorTabs current="lessons" />

      {today ? (
        <section className="sheet letter flat" aria-labelledby="today-h">
          <p className="from">{finished.size ? `Lesson ${placeOf(today.n)} of ${COURSE.length}` : "Your first lesson"}</p>
          <h2 id="today-h" className="title">
            {today.title}
          </h2>
          <p>{today.goal}</p>
          <Link href={`/learn/${today.n}`} className="btn primary wide">
            Start
          </Link>
        </section>
      ) : (
        <section className="sheet letter flat" aria-labelledby="today-h">
          <h2 id="today-h" className="title">
            You&apos;ve done every lesson
          </h2>
          <p>Do any of them again below, or put it all to use in a conversation.</p>
          <Link href="/practice" className="btn primary wide">
            Just talk
          </Link>
        </section>
      )}

      <section className="list" aria-labelledby="all-h">
        <h2 id="all-h">The lessons</h2>
        <ul>
          {COURSE.map((l, i) => (
            <li key={l.n}>
              <Link href={`/learn/${l.n}`}>
                <span className="label">
                  {i + 1}. {l.title}
                </span>
                <span>{finished.has(l.n) ? "Done" : l === today ? "Next" : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <AppFoot />
    </main>
  );
}
