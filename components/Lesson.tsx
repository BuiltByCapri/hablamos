"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { finishCourseLesson } from "../app/actions";
import { lessonTurnText, type LessonReply, type Part } from "../lib/lesson-turn";
import { placeOf, soundOf, type CourseLesson } from "../lib/portuguese/course";
import type { Turn } from "../lib/talk";
import { AccentBar } from "./AccentBar";
import { Say, SLOW_RATE, useSpeech, type SpokenPart } from "./Say";
import { PronounceCheck } from "./PronounceCheck";
import { useListen } from "./useListen";

type Entry = { who: "tutor"; reply: LessonReply } | { who: "me"; text: string };
type Saved = { log: Entry[]; at: number };
type Finished = { missed: string[]; added: number; ok: boolean; cardsFailed?: boolean };
const FAILED: Finished = { ok: false, added: 0, missed: [] };

const ERRORS: Record<number, string> = {
  401: "You were signed out. Sign in again.",
  429: "You've reached today's limit. It starts over tomorrow.",
};
// A lesson left halfway is picked up again for a week.
const KEEP_MS = 7 * 24 * 3600 * 1000;
const HANDS_FREE = "hablamos:handsfree";

const spoken = (say: Part[]): SpokenPart[] => say.map((p) => ({ lang: p.lang === "en" ? "en" : "learning", text: p.text }));

async function session(body: Record<string, unknown>): Promise<Response> {
  return fetch("/api/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

/** A tutor's turn: English as plain text, Portuguese set apart, the way a teacher writes on the board. */
function TutorTurn({ reply }: { reply: LessonReply }) {
  return (
    <p className="teach">
      {reply.say.map((p, i) =>
        p.lang === "pt" ? (
          <strong key={i} lang="pt">
            {p.text}{" "}
          </strong>
        ) : (
          <span key={i}>{p.text} </span>
        ),
      )}
    </p>
  );
}

/**
 * One of the tutor's lessons. It teaches out loud: explains in English, says
 * the Portuguese, has her repeat it, practices it in a short role-play and
 * checks her at the end. A lesson left halfway is kept on this device and
 * picked up again. Finishing records what she missed, for the next lesson to
 * start on, and adds the phrases to her cards.
 */
export function Lesson({
  lesson,
  accent,
  next,
}: {
  lesson: Pick<CourseLesson, "n" | "title" | "goal" | "phrases">;
  accent: string;
  /** The lesson after this one, if the course has one. */
  next: number | null;
}) {
  const storeKey = `hablamos:course:pt:${lesson.n}`;
  const [stage, setStage] = useState<"intro" | "on" | "done">("intro");
  const [log, setLog] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  // While a pronunciation check records, nothing else may use the mic or speak.
  const [checking, setChecking] = useState(false);
  const checkingNow = useRef(false);
  checkingNow.current = checking;
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [handsFree, setHandsFree] = useState(true);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);

  const { speakParts, stop: hush } = useSpeech();
  const mic = useListen(accent);
  const input = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLElement>(null);
  const over = useRef<HTMLHeadingElement>(null);
  const studySession = useRef<string | null>(null);
  const saves = useRef<Promise<void>>(Promise.resolve());
  // Replies to a lesson that has since been left are dropped.
  const live = useRef(0);

  // Leaving by any route ends the lesson's study time; a reply still on its way is dropped.
  useEffect(
    () => () => {
      live.current++;
      endStudyNow.current();
    },
    [],
  );
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(storeKey) ?? "null") as Saved | null;
      if (s && Array.isArray(s.log) && s.log.some((e) => e.who === "me") && Date.now() - s.at < KEEP_MS) setSaved(s);
      const hf = localStorage.getItem(HANDS_FREE);
      if (hf) setHandsFree(hf === "on");
    } catch {
      // A damaged save just means starting fresh.
    }
  }, [storeKey]);
  // Kept as it goes, so leaving at any point loses nothing.
  useEffect(() => {
    if (stage === "on" && log.length) localStorage.setItem(storeKey, JSON.stringify({ log, at: Date.now() } satisfies Saved));
  }, [log, stage, storeKey]);
  useEffect(() => {
    if (stage === "on") region.current?.focus({ preventScroll: true });
    if (stage === "done") over.current?.focus();
  }, [stage]);
  useEffect(() => {
    if (stage === "on") bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [log, busy, stage]);

  function listen() {
    hush();
    setError(null);
    mic.start((said) => void say(said), handsFree ? { pauseMs: 2500 } : {});
  }
  const listenNow = useRef(listen);
  listenNow.current = listen;

  /** Reads a turn of the tutor's, then listens if hands free and there is something to answer. */
  function sayTurn(reply: LessonReply, rate?: number) {
    const at = live.current;
    mic.cancel();
    speakParts(spoken(reply.say), {
      rate,
      onEnd: () => handsFree && !reply.done && at === live.current && mic.supported && !checkingNow.current && listenNow.current(),
    });
  }

  /** Records the lesson. Until that works, the whole lesson stays saved here so saving can be tried again. */
  async function finish(reply: LessonReply, entries: Entry[]) {
    setFinished(null);
    localStorage.setItem(storeKey, JSON.stringify({ log: entries, at: Date.now() } satisfies Saved));
    const res = await finishCourseLesson(lesson.n, reply.missed).catch(() => FAILED);
    setFinished(res);
    if (res.ok) localStorage.removeItem(storeKey);
  }

  /** Asks for the tutor's next turn. Returns whether it came. */
  async function turn(entries: Entry[]): Promise<boolean> {
    const at = live.current;
    setBusy(true);
    setError(null);
    try {
      const turns: Turn[] = entries.map((e) =>
        e.who === "tutor" ? { role: "assistant", content: lessonTurnText(e.reply) } : { role: "user", content: e.text },
      );
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lesson: lesson.n, turns }),
      });
      if (at !== live.current) return true;
      if (!res.ok) {
        setError(ERRORS[res.status] ?? "The tutor didn't answer. Try that again.");
        return false;
      }
      const reply = (await res.json()) as LessonReply;
      if (at !== live.current) return true;
      const next: Entry[] = [...entries, { who: "tutor", reply }];
      setLog(next);
      sayTurn(reply);
      if (reply.done) {
        endStudy();
        setStage("done");
        void finish(reply, next);
      }
      return true;
    } catch {
      if (at !== live.current) return true;
      setError("The connection dropped. Check it and try that again.");
      return false;
    } finally {
      if (at === live.current) setBusy(false);
    }
  }

  /** Counts toward her study time. A failure here never interrupts the lesson. */
  async function record() {
    try {
      const spokeIn = async () => {
        if (!studySession.current) {
          const res = await session({ action: "start", mode: "voice" });
          if (!res.ok) return null;
          studySession.current = (await res.json()).sessionId as string;
        }
        return session({ action: "spoke", sessionId: studySession.current });
      };
      const res = await spokeIn();
      if (res?.status === 409) {
        studySession.current = null;
        await spokeIn();
      }
    } catch {
      // The lesson matters more than the count.
    }
  }

  function endStudy() {
    saves.current = saves.current.then(async () => {
      const id = studySession.current;
      studySession.current = null;
      if (id) await session({ action: "finish", sessionId: id }).catch(() => {});
    });
  }
  const endStudyNow = useRef(endStudy);
  endStudyNow.current = endStudy;

  async function say(text: string) {
    const said = text.trim();
    if (!said || busy) return;
    hush();
    const before = log;
    const entries: Entry[] = [...before, { who: "me", text: said }];
    setLog(entries);
    setValue("");
    // Typing counts too: in a lesson, answering is the work.
    saves.current = saves.current.then(record);
    if (!(await turn(entries))) {
      setLog(before);
      setValue(said);
    }
  }

  function begin(e: { preventDefault(): void }, from: Entry[]) {
    e.preventDefault();
    localStorage.setItem(HANDS_FREE, handsFree ? "on" : "off");
    // iPhones only speak after a tap has spoken once.
    if ("speechSynthesis" in window) {
      const quiet = new SpeechSynthesisUtterance(" ");
      quiet.volume = 0;
      window.speechSynthesis.speak(quiet);
    }
    live.current++;
    setValue("");
    setStage("on");
    // A save that ends on her line never got its answer, so that line is asked again.
    const resumeAt = from.at(-1)?.who === "me" ? from.slice(0, -1) : from;
    const last = resumeAt.at(-1);
    if (last?.who === "tutor" && last.reply.done) {
      // It ended but never saved, so go straight to saving.
      setLog(resumeAt);
      setStage("done");
      void finish(last.reply, resumeAt);
    } else if (last?.who === "tutor") {
      setLog(resumeAt);
      sayTurn(last.reply);
    } else {
      localStorage.removeItem(storeKey);
      setLog([]);
      void turn([]);
    }
  }

  function leave() {
    live.current++;
    hush();
    mic.cancel();
  }

  // ---------------------------------------------------------------- before

  if (stage === "intro") {
    return (
      <form onSubmit={(e) => begin(e, saved?.log ?? [])}>
        <section className="sheet letter flat lesson-intro" aria-labelledby="intro-h">
          <p className="from">Lesson {placeOf(lesson.n)}</p>
          <h2 id="intro-h" className="title">
            {lesson.title}
          </h2>
          <p>{lesson.goal}</p>
          <p className="note">
            Your tutor explains in English and says the Portuguese. Repeat after it, then try it out in a short scene. At the end
            it checks you on what you learned.
          </p>
          {mic.supported && (
            <label className="check">
              <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
              <span>Listen for my answer as soon as the tutor stops talking</span>
            </label>
          )}
        </section>
        {saved ? (
          <div className="pair-buttons">
            <button type="button" className="btn" onClick={(e) => begin(e, [])}>
              Start over
            </button>
            <button type="submit" className="primary">
              Pick up where I left off
            </button>
          </div>
        ) : (
          <button type="submit" className="primary wide">
            Start the lesson
          </button>
        )}
        <p className="newhere">Your tutor here is an AI.</p>
      </form>
    );
  }

  // ---------------------------------------------------------------- after

  if (stage === "done") {
    const wrap = log.at(-1);
    return (
      <>
        <section className="sheet letter flat" aria-labelledby="done-h">
          <p className="from">Lesson {placeOf(lesson.n)} done</p>
          <h2 id="done-h" className="title" ref={over} tabIndex={-1}>
            {lesson.title}
          </h2>
          {wrap?.who === "tutor" && <TutorTurn reply={wrap.reply} />}
          <h3 className="field-label">What you learned</h3>
          <ul className="learned">
            {lesson.phrases.map(([pt, en]) => (
              <li key={pt}>
                <Say text={pt} />
                <span className="en">{en}</span>
              </li>
            ))}
          </ul>
          {finished && finished.missed.length > 0 && (
            <>
              <h3 className="field-label">To work on</h3>
              <p>Your next lesson starts by going over these.</p>
              <ul className="learned">
                {[...new Set(finished.missed)].map((m) => (
                  <li key={m}>
                    <Say text={m} className="redpen" />
                  </li>
                ))}
              </ul>
            </>
          )}
          {!finished ? (
            <p role="status">Saving...</p>
          ) : !finished.ok ? (
            <>
              <p role="alert" className="flash flash-error">
                This lesson didn&apos;t save. Your connection may have dropped.
              </p>
              {wrap?.who === "tutor" && (
                <button type="button" className="inked" onClick={() => void finish(wrap.reply, log)}>
                  Try saving again
                </button>
              )}
            </>
          ) : finished.cardsFailed ? (
            <p role="status">Saved. The phrases didn&apos;t make it into your cards this time.</p>
          ) : (
            <p role="status">
              {finished.added > 0 ? (
                <>
                  The phrases are in your cards. They&apos;re the newest letter on <Link href="/">Letters</Link>.
                </>
              ) : (
                "Saved. You already had these phrases in your cards."
              )}
            </p>
          )}
        </section>
        <div className="pair-buttons">
          <Link href="/learn" className="btn">
            All lessons
          </Link>
          {next ? (
            <Link href={`/learn/${next}`} className="btn primary">
              Next lesson
            </Link>
          ) : (
            <Link href="/practice" className="btn primary">
              Just talk
            </Link>
          )}
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------- during

  const last = log.at(-1);
  const latest = last?.who === "tutor" ? last.reply : null;
  return (
    <section aria-label={`Lesson ${placeOf(lesson.n)}, ${lesson.title}`} ref={region} tabIndex={-1}>
      <div className="sheet call-log">
        <div role="log" aria-live="polite" className="call-lines">
          {log.map((e, n) =>
            e.who === "me" ? (
              <p key={n} className="mine" lang="pt">
                {e.text}
              </p>
            ) : (
              <div key={n} className="theirs">
                {e.reply.correction && (
                  <p className="fixed">
                    <span className="redpen" lang="pt">
                      {e.reply.correction.better}
                    </span>
                    {e.reply.correction.why && <span className="why">{e.reply.correction.why}</span>}
                  </p>
                )}
                <TutorTurn reply={e.reply} />
              </div>
            ),
          )}
          {busy && <p className="waiting">{log.length ? "..." : "Starting..."}</p>}
        </div>
        {mic.listening && (
          <p className="mine live" lang="pt">
            {mic.heard || "Listening..."}
          </p>
        )}
        {latest?.expect && !busy && (
          <div className="expect">
            <span className="field-label">Your turn</span>
            <Say text={latest.expect.pt} />
            {latest.expect.en && <span className="en">{latest.expect.en}</span>}
            {soundOf(lesson.phrases, latest.expect.pt) && <span className="en">{soundOf(lesson.phrases, latest.expect.pt)}</span>}
            <PronounceCheck
              key={`${log.length}:${latest.expect.pt}`}
              text={latest.expect.pt}
              onStart={() => {
                mic.cancel();
                hush();
              }}
              onRecording={setChecking}
            />
          </div>
        )}
        {latest && !checking && (
          <div className="call-tools">
            <button type="button" className="link link-mono" onClick={() => sayTurn(latest)}>
              Again
            </button>
            <button type="button" className="link link-mono" onClick={() => sayTurn(latest, SLOW_RATE)}>
              Slower
            </button>
          </div>
        )}
      </div>

      {(error || (mic.problem && !mic.listening)) && (
        <p role="alert" className="flash flash-error">
          {error ?? mic.problem}
        </p>
      )}

      <div className="dock">
        {log.length === 0 && !busy ? (
          <button type="button" className="primary wide" onClick={() => void turn([])}>
            Try again
          </button>
        ) : (
          <>
            {mic.supported && (
              <button
                type="button"
                className={`wide ${mic.listening ? "danger" : "primary"}`}
                disabled={busy || checking}
                onClick={mic.listening ? mic.stop : listen}
              >
                {mic.listening ? "Done talking" : "Speak"}
              </button>
            )}
            {!mic.listening && (
              <form
                className="call-type"
                onSubmit={(e) => {
                  e.preventDefault();
                  void say(value);
                }}
              >
                <label className="sr-only" htmlFor="lesson-text">
                  Type your answer
                </label>
                <input
                  id="lesson-text"
                  ref={input}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={mic.supported ? "Or type it" : "Type your answer"}
                  lang="pt"
                  maxLength={1000}
                  autoCapitalize="off"
                  autoComplete="off"
                  enterKeyHint="send"
                />
                <button type="submit" disabled={busy || !value.trim()}>
                  Send
                </button>
              </form>
            )}
            {value && !mic.listening && <AccentBar lang="pt" inputRef={input} value={value} onChange={setValue} disabled={busy} />}
          </>
        )}
        <Link href="/learn" className="link link-mono link-red leave" onClick={leave}>
          Stop for now
        </Link>
      </div>
      <div ref={bottom} />
    </section>
  );
}
