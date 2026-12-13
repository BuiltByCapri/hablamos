"use client";

import { useRef, useState, type FormEvent } from "react";
import { compareLine } from "../lib/listen";
import type { Line } from "../lib/portuguese/lessons";
import { AccentBar } from "./AccentBar";
import { Say } from "./Say";
import { useListen } from "./useListen";

type Try = ReturnType<typeof compareLine>;

/** A dialog to say back, line by line: out loud, or typed where there is no microphone. */
export function Dialog({ lines }: { lines: Line[] }) {
  const [english, setEnglish] = useState(true);
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [tries, setTries] = useState<Record<number, Try>>({});
  const list = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const mic = useListen("pt-BR");
  const type = typing || !mic.supported;

  const check = (n: number, said: string) => setTries((t) => ({ ...t, [n]: compareLine(lines[n].pt, said) }));

  function begin(n: number) {
    setActive(n);
    setTries((t) => {
      const { [n]: _old, ...rest } = t;
      return rest;
    });
    if (type) {
      setValue("");
      requestAnimationFrame(() => input.current?.focus());
      return;
    }
    // Whatever is still being read aloud would be heard as her.
    window.speechSynthesis?.cancel();
    document.querySelectorAll("audio").forEach((a) => a.pause());
    mic.start((said) => check(n, said), { pauseMs: 1800 });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (active === null || !value.trim()) return;
    check(active, value);
    const n = active;
    setActive(null);
    requestAnimationFrame(() => list.current?.children[n]?.querySelector<HTMLElement>(".speak-small")?.focus());
  }

  return (
    <div>
      <div className="dialog-tools">
        <label className="check">
          <input type="checkbox" checked={english} onChange={(e) => setEnglish(e.target.checked)} />
          <span>Show the English</span>
        </label>
        {mic.supported && (
          <label className="check">
            <input
              type="checkbox"
              checked={typing}
              onChange={(e) => {
                mic.cancel();
                setActive(null);
                setTyping(e.target.checked);
              }}
            />
            <span>Type instead</span>
          </label>
        )}
      </div>
      <ol className="dialog" ref={list}>
        {lines.map((l, n) => {
          const t = tries[n];
          const listening = active === n && mic.listening;
          return (
            <li key={n}>
              <span className="mono who">{l.who}</span>
              <Say text={l.pt} />
              {english && <span className="en">{l.en}</span>}
              {t && (
                <p className="said" role="status">
                  {t.good ? <span className="tick">Got it. </span> : <span className="sr-only">Try the underlined words again: </span>}
                  {!t.good && (
                    <span className="redpen" lang="pt">
                      {t.words.map((w, i) => (
                        <span key={i}>
                          {i > 0 && " "}
                          {w.ok ? w.w : <u className="miss">{w.w}</u>}
                        </span>
                      ))}
                    </span>
                  )}
                </p>
              )}
              {active === n && type ? (
                <form onSubmit={submit}>
                  <label className="sr-only" htmlFor="say-back">
                    Type the line
                  </label>
                  <input
                    id="say-back"
                    ref={input}
                    className="hand-input"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    lang="pt"
                    autoCapitalize="off"
                    autoCorrect="off"
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="done"
                  />
                  <AccentBar lang="pt" inputRef={input} value={value} onChange={setValue} />
                  <button type="submit" className="inked" disabled={!value.trim()}>
                    Check
                  </button>
                </form>
              ) : listening ? (
                <button type="button" className="speak-small on" onClick={mic.stop}>
                  {mic.heard || "Listening. Tap when you're done"}
                </button>
              ) : (
                <button type="button" className="speak-small" onClick={() => begin(n)}>
                  {type ? "Type it" : t ? "Say it again" : "Say it"}
                </button>
              )}
              {active === n && !mic.listening && mic.problem && !type && (
                <p className="note" role="alert">
                  {mic.problem}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
