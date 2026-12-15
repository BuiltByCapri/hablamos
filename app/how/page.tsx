import Link from "next/link";
import { asLang, LANGUAGES } from "../../lib/language";
import { requireUser } from "../../lib/supabase/server";
import { AppFoot, AppNav } from "../../components/AppNav";

// How the app works, written as a letter like everything else here. Linked
// from the foot of every page and from Letters while there is little in it.
export default async function HowPage() {
  const { profile } = await requireUser("/how");
  const lang = asLang(profile.language);
  const language = LANGUAGES[lang].name;
  const hello = LANGUAGES[lang].hello;
  const name = profile.display_name?.trim() || null;

  return (
    <main className="page">
      <AppNav tutor={profile.is_tutor} />
      <article className="sheet letter how">
        <p className="from">From Hablamos · How it works</p>
        <p className="dear">{name ? `${hello} ${name},` : `${hello},`}</p>
        <p>
          {lang === "pt"
            ? "Here's how this works. Your Portuguese starts with sets for a trip to Brazil, and grows with whatever you add."
            : "Here's how this works. Everything you study comes from your own lessons."}
        </p>

        <h2>Letters</h2>
        <p>
          When your tutor sends a lesson, it arrives on <Link href="/">Letters</Link>: dated, signed, with the new words,
          phrases and grammar inside. The newest lesson is open at the top. Earlier ones are listed underneath.
        </p>

        <h2>Add</h2>
        <p>
          To add your own, tap <Link href="/add">Add</Link>. Paste your notes, or attach a photo of the board, a PDF or a
          Word file, and press Read my material. Hablamos picks out the words, phrases and grammar. You check them, fix
          anything, then add them. To add a single word, open Add one word by hand on the same page.
        </p>

        <h2>Practice</h2>
        <p>
          Tap <Link href="/flashcards">Practice</Link>. Each word and phrase is an index card. Tap it to turn it over, then say
          whether you knew it. Anything you miss is gathered under To revisit, so you can practice just those.
        </p>
        <p>
          Or choose <Link href="/quiz">Quiz</Link> at the top of Practice. Pick what it covers, a letter, a topic, what you keep
          missing, nationalities or present tense verbs, and how long. The quiz checks your answers, accents
          included, and anything you miss comes back under To revisit.
        </p>

        {lang === "pt" && (
          <>
            <h2>Listening</h2>
            <p>
              <Link href="/lessons">Listening</Link>, also at the top of Practice, has ten short lessons with real Brazilian voices.
              Press play, then go through the conversation one line at a time: tap a line to hear it, press Say it and repeat. It
              underlines the words it didn&apos;t catch.
            </p>
          </>
        )}

        {lang === "pt" && (
          <>
            <h2>Lessons</h2>
            <p>
              <Link href="/learn">Tutor</Link> gives you a short spoken lesson each day, in the order you&apos;ll need things in São
              Paulo. Your tutor explains in English and says the Portuguese, you repeat it, then you try it in a little scene. At
              the end it checks you. Anything you got wrong comes back at the start of the next lesson, and the phrases go into
              your cards. Leave halfway and it picks up where you stopped.
            </p>
          </>
        )}

        <h2>{lang === "pt" ? "Just talk" : "Tutor"}</h2>
        <p>
          <Link href="/practice">{lang === "pt" ? "Just talk" : "Tutor"}</Link> is a spoken conversation with an AI tutor that knows your words. Pick a scene, then
          press Speak and talk. Press it again when you&apos;re done. Tap English if you don&apos;t follow, or Help me if you
          don&apos;t know what to say. Mistakes are corrected in red, and when you hang up you choose which ones become cards.
        </p>

        <h2>Grammar &amp; reference</h2>
        <p>
          <Link href="/reference">Grammar &amp; reference</Link> has the verb conjugator, subject pronouns, the regular endings, ser
          and estar, countries and nationalities, numbers and the alphabet. Tap any {language} word to hear it.
        </p>

        <h2>Notes</h2>
        <p>
          <Link href="/notes">Notes</Link> are yours alone. Your tutor never sees them.
        </p>

        <h2>Two languages</h2>
        <p>
          Switch between Spanish and Brazilian Portuguese in <Link href="/settings">Settings</Link>. Each keeps its own letters,
          cards and quizzes, and the other is there when you come back.
        </p>

        <h2>What your tutor sees</h2>
        <p>
          Which days you studied and for how long, which words you know and which you keep missing. Never your notes.
        </p>

        <p className="sign">Hablamos</p>
      </article>
      <AppFoot />
    </main>
  );
}
