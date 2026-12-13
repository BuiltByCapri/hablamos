"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { keepCorrections } from "../app/actions";
import { LANGUAGES, type Lang } from "../lib/language";
import { LEVELS, SCENES, type LevelId, type SceneId } from "../lib/scenes";
import type { Correction, TalkReply, Turn } from "../lib/talk";
import { AccentBar } from "./AccentBar";
import { SLOW_RATE, useSpeech } from "./Say";
import { useListen } from "./useListen";

type Entry = { who: "tutor"; reply: TalkReply } | { who: "me"; text: string };
type Kept = Correction & { keep: boolean };

const TALK_ERRORS: Record<number, string> = {
  401: "You were signed out. Sign in again.",
  429: "You've reached today's limit. It starts over tomorrow.",
};

async function session(body: Record<string, unknown>): Promise<Response> {
  return fetch("/api/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

/**
 * A spoken conversation. She picks a scene, the tutor opens, then they take
 * turns: she speaks (or types), it answers out loud and corrects at most one
 * thing. Hanging up shows every correction, to keep as cards.
 * The study session starts with the first thing she says, so opening and
 * leaving creates nothing.
 */
export function Call({ lang, accent, lesson }: { lang: Lang; accent: string; lesson: { n: number; title: string } | null }) {
  const [scene, setScene] = useState<SceneId>("free");
  const [level, setLevel] = useState<LevelId>("new");
  const [handsFree, setHandsFree] = useState(false);
  const [stage, setStage] = useState<"setup" | "talking" | "done">("setup");
  const [log, setLog] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [english, setEnglish] = useState(false);
  const [help, setHelp] = useState(false);
  const [value, setValue] = useState("");
  const [kept, setKept] = useState<Kept[]>([]);
  const [saved, setSaved] = useState<"no" | "saving" | "yes" | "failed">("no");

  const { speak, stop: hush } = useSpeech();
  const mic = useListen(accent);
  const input = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const studySession = useRef<string | null>(null);
  const callId = useRef("");
  // Replies to a call that has since ended are dropped.
  const live = useRef(0);
  const name = LANGUAGES[lang].name;
  // Saves go one at a time, so hanging up never overtakes the last thing she said.
  const saves = useRef<Promise<void>>(Promise.resolve());
  const region = useRef<HTMLElement>(null);
  const over = useRef<HTMLHeadingElement>(null);

  // Leaving the page ends the call: a reply still on its way is neither read out nor answered.
  useEffect(() => () => void live.current++, []);
  useEffect(() => {
    if (stage === "talking") region.current?.focus({ preventScroll: true });
    if (stage === "done") over.current?.focus();
  }, [stage]);

  useEffect(() => {
    const was = localStorage.getItem(`hablamos:level:${lang}`);
    const found = LEVELS.find((l) => l.id === was);
    if (found) setLevel(found.id);
  }, [lang]);
  useEffect(() => {
    if (stage === "talking") bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [log, busy, stage, help, english]);

  function listen() {
    hush();
    setError(null);
    mic.start((said) => void say(said, true), handsFree ? { pauseMs: 2500 } : {});
  }
  // speak's onEnd runs long after the render that called it, so it goes through a ref.
  const listenNow = useRef(listen);
  listenNow.current = listen;

  /** Reads a line of the tutor's, then listens if the call is hands free. */
  function sayLine(text: string, rate?: number) {
    const call = live.current;
    mic.cancel();
    speak(text, { rate, onEnd: () => handsFree && call === live.current && listenNow.current() });
  }

  /** Asks for the tutor's next line. Returns whether it came. */
  async function turn(entries: Entry[]): Promise<boolean> {
    const call = live.current;
    setBusy(true);
    setError(null);
    setHelp(false);
    setEnglish(false);
    try {
      const turns: Turn[] = entries.map((e) =>
        e.who === "tutor" ? { role: "assistant", content: e.reply.reply } : { role: "user", content: e.text },
      );
      const res = await fetch("/api/talk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang, scene, level, lesson: lesson?.n ?? null, turns }),
      });
      if (call !== live.current) return true;
      if (!res.ok) {
        setError(TALK_ERRORS[res.status] ?? "The line dropped. Try that again.");
        return false;
      }
      const reply = (await res.json()) as TalkReply;
      if (call !== live.current) return true;
      setLog([...entries, { who: "tutor", reply }]);
      sayLine(reply.reply);
      return true;
    } catch {
      if (call !== live.current) return true;
      setError("The line dropped. Check your connection and try that again.");
      return false;
    } finally {
      if (call === live.current) setBusy(false);
    }
  }

  /** Counts toward her study time. A failure here never interrupts the call. */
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
        // Idle for ten minutes, so that session is over. Carry on in a fresh one.
        studySession.current = null;
        await spokeIn();
      }
    } catch {
      // The call matters more than the count.
    }
  }

  async function say(text: string, spoke: boolean) {
    const said = text.trim();
    if (!said || busy) return;
    hush();
    const before = log;
    const entries: Entry[] = [...before, { who: "me", text: said }];
    setLog(entries);
    setValue("");
    if (spoke) saves.current = saves.current.then(record);
    if (!(await turn(entries))) {
      // Put it back where she can send it again.
      setLog(before);
      setValue(said);
    }
  }

  function begin(e: FormEvent) {
    e.preventDefault();
    localStorage.setItem(`hablamos:level:${lang}`, level);
    // iPhones only speak after a tap has spoken once.
    if ("speechSynthesis" in window) {
      const quiet = new SpeechSynthesisUtterance(" ");
      quiet.volume = 0;
      window.speechSynthesis.speak(quiet);
    }
    live.current++;
    callId.current = crypto.randomUUID();
    setLog([]);
    setValue("");
    setSaved("no");
    setStage("talking");
    void turn([]);
  }

  function hangUp() {
    live.current++;
    hush();
    mic.cancel();
    setBusy(false);
    const seen = new Set<string>();
    setKept(
      log.flatMap((e) => {
        const c = e.who === "tutor" ? e.reply.correction : null;
        if (!c || seen.has(c.better.toLowerCase())) return [];
        seen.add(c.better.toLowerCase());
        return [{ ...c, keep: true }];
      }),
    );
    saves.current = saves.current.then(async () => {
      const id = studySession.current;
      studySession.current = null;
      if (id) await session({ action: "finish", sessionId: id }).catch(() => {});
    });
    setStage("done");
  }

  async function keep() {
    setSaved("saving");
    const res = await keepCorrections(
      lang,
      callId.current,
      scene,
      kept.filter((k) => k.keep).map(({ better, betterEn }) => ({ better, betterEn })),
    ).catch(() => ({ ok: false }));
    setSaved(res.ok ? "yes" : "failed");
  }

  // ---------------------------------------------------------------- setup

  if (stage === "setup") {
    return (
      <form onSubmit={begin}>
        <div className="sheet quiz-setup">
          {lesson ? (
            <p>
              About <strong>{lesson.title}</strong>, the dialog you just heard.
            </p>
          ) : (
            <fieldset>
              <legend className="field-label">What about</legend>
              {SCENES.map((s) => (
                <label key={s.id} className="check">
                  <input type="radio" name="scene" checked={scene === s.id} onChange={() => setScene(s.id)} />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
          )}
          <fieldset>
            <legend className="field-label">Your {name}</legend>
            {LEVELS.map((l) => (
              <label key={l.id} className="check">
                <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
                <span>{l.label}</span>
              </label>
            ))}
          </fieldset>
          {mic.supported && (
            <fieldset>
              <legend className="field-label">Hands free</legend>
              <label className="check">
                <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                <span>Listen as soon as the tutor stops talking</span>
              </label>
            </fieldset>
          )}
        </div>
        <button type="submit" className="primary wide">
          Start the call
        </button>
        <p className="newhere">Your tutor here is an AI.</p>
      </form>
    );
  }

  // ---------------------------------------------------------------- hung up

  if (stage === "done") {
    const chosen = kept.filter((k) => k.keep).length;
    return (
      <>
        <section className="sheet letter flat" aria-labelledby="over-h">
          <h2 id="over-h" className="title" ref={over} tabIndex={-1}>
            {log.some((e) => e.who === "me") ? "Nice talking" : "Call ended"}
          </h2>
          {kept.length === 0 ? (
            <p>{log.some((e) => e.who === "me") ? "Nothing to correct this time." : "Call back whenever you like."}</p>
          ) : (
            <>
              <p>Here is what came up. Keep the ones you want as cards.</p>
              <ul className="kept">
                {kept.map((k, n) => (
                  <li key={k.better}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={k.keep}
                        disabled={saved === "yes" || saved === "saving"}
                        onChange={() => setKept((list) => list.map((x, i) => (i === n ? { ...x, keep: !x.keep } : x)))}
                      />
                      <span>
                        <span className="redpen" lang={lang}>
                          {k.better}
                        </span>
                        <span className="en">{k.betterEn}</span>
                        {k.why && <span className="why">{k.why}</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {saved === "failed" && (
                <p role="alert" className="flash flash-error">
                  Those didn&apos;t save. Try again.
                </p>
              )}
              {saved === "yes" ? (
                <p role="status">
                  In your cards. They&apos;re the newest letter on <Link href="/">Letters</Link>.
                </p>
              ) : (
                <button type="button" className="inked" disabled={!chosen || saved === "saving"} onClick={keep}>
                  {saved === "saving" ? "Saving..." : `Add ${chosen} to my cards`}
                </button>
              )}
            </>
          )}
        </section>
        <div className="pair-buttons">
          <Link href={lesson ? `/lessons/${lesson.n}` : "/"} className="btn">
            Done
          </Link>
          <button type="button" className="primary" onClick={() => setStage("setup")}>
            Call again
          </button>
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------- talking

  const last = log.at(-1);
  const latest = last?.who === "tutor" ? last.reply : null;
  return (
    <section aria-label="On a call" ref={region} tabIndex={-1}>
      <div className="sheet call-log">
        <div role="log" aria-live="polite" className="call-lines">
          {log.map((e, n) =>
            e.who === "me" ? (
              <p key={n} className="mine" lang={lang}>
                {e.text}
              </p>
            ) : (
              <div key={n} className="theirs">
                {e.reply.correction && (
                  <p className="fixed">
                    <span className="redpen" lang={lang}>
                      {e.reply.correction.better}
                    </span>
                    {e.reply.correction.why && <span className="why">{e.reply.correction.why}</span>}
                  </p>
                )}
                <p lang={lang}>{e.reply.reply}</p>
              </div>
            ),
          )}
          {busy && <p className="waiting">{log.length ? "..." : "Calling..."}</p>}
        </div>
        {mic.listening && (
          <p className="mine live" lang={lang}>
            {mic.heard || "Listening..."}
          </p>
        )}
        {latest && english && <p className="en">{latest.replyEn}</p>}
        {latest?.hint && help && (
          <p className="helping">
            You could say: <strong lang={lang}>{latest.hint.text}</strong> <span className="en">{latest.hint.en}</span>
          </p>
        )}
        {latest && (
          <div className="call-tools">
            <button type="button" className="link link-mono" onClick={() => sayLine(latest.reply)}>
              Again
            </button>
            <button type="button" className="link link-mono" onClick={() => sayLine(latest.reply, SLOW_RATE)}>
              Slower
            </button>
            <button type="button" className="link link-mono" aria-pressed={english} onClick={() => setEnglish((x) => !x)}>
              English
            </button>
            {latest.hint && (
              <button type="button" className="link link-mono" aria-pressed={help} onClick={() => setHelp((x) => !x)}>
                Help me
              </button>
            )}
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
                disabled={busy}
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
                  void say(value, false);
                }}
              >
                <label className="sr-only" htmlFor="call-text">
                  Type in {name}
                </label>
                <input
                  id="call-text"
                  ref={input}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={mic.supported ? "Or type it" : `Type in ${name}`}
                  lang={lang}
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
            {value && !mic.listening && <AccentBar lang={lang} inputRef={input} value={value} onChange={setValue} disabled={busy} />}
          </>
        )}
        <button type="button" className="link link-mono link-red leave" onClick={hangUp}>
          Hang up
        </button>
      </div>
      <div ref={bottom} />
    </section>
  );
}
