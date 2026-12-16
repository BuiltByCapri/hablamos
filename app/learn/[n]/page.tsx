import { notFound, redirect } from "next/navigation";
import { nextAfter, readProgress } from "../../../lib/course";
import { getServerClient, requireUser } from "../../../lib/supabase/server";
import { asLang, speechFor } from "../../../lib/language";
import { courseLesson, nextInCourse, placeOf } from "../../../lib/portuguese/course";
import { AppFoot, AppNav } from "../../../components/AppNav";
import { Lesson } from "../../../components/Lesson";
import { VoiceProvider } from "../../../components/Say";

type Params = Promise<{ n: string }>;

export default async function CourseLessonPage({ params }: { params: Params }) {
  const { n } = await params;
  const lesson = /^\d+$/.test(n) ? courseLesson(Number(n)) : null;
  if (!lesson) notFound();
  const { user, profile } = await requireUser(`/learn/${lesson.n}`);
  if (asLang(profile.language) !== "pt") redirect("/practice");
  const speech = speechFor("pt", profile);
  // Next is the first lesson she hasn't done, not the next in order; if her
  // progress can't be read, the next in order will do.
  const next = await readProgress(getServerClient(), user.id).then(
    (p) => nextAfter(p, lesson.n),
    () => nextInCourse(lesson.n),
  );

  return (
    <VoiceProvider {...speech}>
      <main className="page">
        <AppNav tutor={profile.is_tutor} />
        <h1 className="sr-only">
          Lesson {placeOf(lesson.n)}: {lesson.title}
        </h1>
        <Lesson
          key={lesson.n}
          lesson={{ n: lesson.n, title: lesson.title, goal: lesson.goal, phrases: lesson.phrases }}
          accent={speech.accent}
          next={next}
        />
        <AppFoot />
      </main>
    </VoiceProvider>
  );
}
