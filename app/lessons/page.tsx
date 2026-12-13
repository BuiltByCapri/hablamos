import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "../../lib/supabase/server";
import { asLang } from "../../lib/language";
import { LESSONS } from "../../lib/portuguese/lessons";
import { LINGOHUT_HOME, lingoHutUrl, STARTER_SETS } from "../../lib/portuguese/sets";
import { AppFoot, AppNav } from "../../components/AppNav";
import { Credit } from "../../components/Credit";
import { PracticeTabs } from "../../components/PracticeTabs";

// Listening lessons. Portuguese only, so anyone studying Spanish goes to Practice.
export default async function LessonsPage() {
  const { profile } = await requireUser("/lessons");
  if (asLang(profile.language) !== "pt") redirect("/flashcards");

  return (
    <main className="page">
      <AppNav tutor={profile.is_tutor} />
      <h1 className="sr-only">Listening</h1>
      <PracticeTabs current="lessons" lang="pt" />
      <section className="list" aria-labelledby="listen-h">
        <h2 id="listen-h">Listen, then say it back</h2>
        <ul>
          {LESSONS.map((l) => (
            <li key={l.n}>
              <Link href={`/lessons/${l.n}`}>
                <span className="label">
                  {l.n}. {l.title}
                </span>
                <span>{l.sound}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="list" aria-labelledby="hut-h">
        <h2 id="hut-h">More to listen to</h2>
        <p className="note">
          Free word lessons at <a href={LINGOHUT_HOME}>LingoHut</a>, matched to your sets. They open on their site.
        </p>
        <ul>
          {STARTER_SETS.filter((s) => s.lingoHut?.length).map((s) => (
            <li key={s.key} className="hut">
              <span className="label">{s.title}</span>
              <span className="hut-links">
                {s.lingoHut!.map((h) => (
                  <a key={h.path} href={lingoHutUrl(h.path)} target="_blank" rel="noreferrer">
                    {h.label}
                  </a>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <Credit />
      <AppFoot />
    </main>
  );
}
