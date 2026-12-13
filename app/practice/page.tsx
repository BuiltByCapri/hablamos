import { requireUser } from "../../lib/supabase/server";
import { asLang, speechFor } from "../../lib/language";
import { lessonByNumber } from "../../lib/portuguese/lessons";
import { AppFoot, AppNav } from "../../components/AppNav";
import { Call } from "../../components/Call";
import { VoiceProvider } from "../../components/Say";

type Search = Promise<{ lesson?: string }>;

export default async function PracticePage({ searchParams }: { searchParams: Search }) {
  const { lesson: n } = await searchParams;
  const { profile } = await requireUser(n ? `/practice?lesson=${encodeURIComponent(n)}` : "/practice");
  const lang = asLang(profile.language);
  const speech = speechFor(lang, profile);
  const lesson = lang === "pt" && n && /^\d+$/.test(n) ? lessonByNumber(Number(n)) : null;

  return (
    <VoiceProvider {...speech}>
      <main className="page">
        <AppNav tutor={profile.is_tutor} />
        <h1 className="title">Call</h1>
        <Call key={lesson?.n ?? "free"} lang={lang} accent={speech.accent} lesson={lesson ? { n: lesson.n, title: lesson.title } : null} />
        <AppFoot />
      </main>
    </VoiceProvider>
  );
}
