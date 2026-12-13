"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { joinHeard } from "../lib/listen";

// The browser's own speech recognition. Not every browser has it, so whatever
// uses this always offers typing too.

type RecognitionEvent = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function recognizer(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone is blocked for this site. Allow it in your browser, or type instead.",
  "service-not-allowed": "Listening is turned off on this device. On an iPhone, turn on Dictation in Settings. Or type instead.",
  "audio-capture": "No microphone found. You can type instead.",
  "no-speech": "Didn't catch anything. Try again.",
  network: "Listening needs a connection. Try again, or type instead.",
};

/**
 * `start` listens until `stop`, or until `pauseMs` of quiet after she has
 * said something, then hands over what it heard. `cancel` throws it away.
 */
export function useListen(accent: string) {
  // Assumed until the page is up, so the button doesn't flash in.
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const current = useRef<Recognition | null>(null);

  useEffect(() => setSupported(!!recognizer()), []);

  const cancel = useCallback(() => {
    const rec = current.current;
    current.current = null;
    if (rec) {
      rec.onresult = rec.onend = rec.onerror = null;
      rec.abort();
    }
    setListening(false);
    setHeard("");
    setProblem(null);
  }, []);
  useEffect(() => cancel, [cancel]);
  // Anything that starts talking would be heard as her, so it ends the listening.
  useEffect(() => {
    if (!listening) return;
    const tapped = (e: MouseEvent) => e.target instanceof Element && e.target.closest(".say") && cancel();
    document.addEventListener("play", cancel, true);
    document.addEventListener("click", tapped, true);
    return () => {
      document.removeEventListener("play", cancel, true);
      document.removeEventListener("click", tapped, true);
    };
  }, [listening, cancel]);

  function start(onDone: (text: string) => void, opts: { pauseMs?: number } = {}) {
    cancel();
    const Make = recognizer();
    if (!Make) {
      setSupported(false);
      return;
    }
    const rec = new Make();
    rec.lang = accent;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    let text = "";
    let quiet: ReturnType<typeof setTimeout> | undefined;
    rec.onresult = (e) => {
      text = joinHeard(Array.from(e.results, (r) => ({ transcript: r[0].transcript, isFinal: r.isFinal })));
      setHeard(text);
      if (opts.pauseMs) {
        clearTimeout(quiet);
        quiet = setTimeout(() => rec.stop(), opts.pauseMs);
      }
    };
    rec.onerror = (e) => {
      if (e.error !== "aborted") setProblem(PROBLEMS[e.error] ?? "Couldn't listen just now. Try again, or type instead.");
    };
    rec.onend = () => {
      clearTimeout(quiet);
      if (current.current !== rec) return;
      current.current = null;
      setListening(false);
      setHeard("");
      if (text) {
        setProblem(null);
        onDone(text);
      }
    };
    try {
      rec.start();
      current.current = rec;
      setListening(true);
    } catch {
      setProblem("Couldn't start the microphone. You can type instead.");
    }
  }

  return { supported, listening, heard, problem, start, stop: () => current.current?.stop(), cancel };
}
