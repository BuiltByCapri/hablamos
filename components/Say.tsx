"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { langOfAccent } from "../lib/language";
import { rankVoice, sentences, voicesFor } from "../lib/voices";

// Tap to hear, as the planner did it: the browser's own speech, a voice ranked
// for quality and for the student's accent, a little slower than conversation.

type Voice = { accent: string; voice: string | null };
const VoiceContext = createContext<Voice>({ accent: "es-MX", voice: null });

/** Wraps a page so every Say on it uses the student's accent and chosen voice. */
export function VoiceProvider({ accent, voice, children }: Voice & { children: ReactNode }) {
  return <VoiceContext.Provider value={{ accent, voice }}>{children}</VoiceContext.Provider>;
}

function useVoices(accent: string): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => setVoices(voicesFor(window.speechSynthesis.getVoices(), accent));
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, [accent]);
  return voices;
}

export const NORMAL_RATE = 0.85;
export const SLOW_RATE = 0.6;

type SpeakOpts = { rate?: number; onEnd?: () => void };
/** A stretch of speech in one language: the one being learned, or English to explain it. */
export type SpokenPart = { lang: "en" | "learning"; text: string };
// English explanations are read at an ordinary pace; only the new language is slowed down.
const ENGLISH_RATE = 1;

/**
 * Says things in the student's language, or a mix of English and her language
 * in their own voices. `onEnd` runs once it has finished, not when it was interrupted.
 */
// One count for the whole page, so any speech stops every other speech in
// progress, not just its own: tapping a word mid-sentence silences the tutor
// instead of skipping one of its sentences.
let speaking = 0;

export function useSpeech(): {
  speak: (text: string, opts?: SpeakOpts) => void;
  speakParts: (parts: SpokenPart[], opts?: SpeakOpts) => void;
  stop: () => void;
} {
  const { accent, voice } = useContext(VoiceContext);
  const voices = useVoices(accent);
  const english = useVoices("en-US");
  const stop = useCallback(() => {
    speaking++;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // Leaving the page stops it mid-sentence.
  useEffect(() => stop, [stop]);

  const best = (list: SpeechSynthesisVoice[], tag: string) => [...list].sort((a, b) => rankVoice(b, tag) - rankVoice(a, tag))[0] ?? null;

  function speakParts(parts: SpokenPart[], opts: SpeakOpts = {}) {
    if (typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      opts.onEnd?.();
      return;
    }
    stop();
    const mine = speaking;
    const learning = (voice && voices.find((v) => v.name === voice)) || best(voices, accent);
    const explaining = best(english, "en-US");
    // One sentence at a time: Chrome goes quiet partway through a long one.
    const queue = parts.flatMap((p) =>
      sentences(p.text).map((text) =>
        p.lang === "en"
          ? { text, voice: explaining, lang: explaining?.lang ?? "en-US", rate: ENGLISH_RATE }
          : { text, voice: learning, lang: learning?.lang ?? accent, rate: opts.rate ?? NORMAL_RATE },
      ),
    );
    const next = (i: number) => {
      if (mine !== speaking) return;
      if (i >= queue.length) {
        opts.onEnd?.();
        return;
      }
      const q = queue[i];
      const utter = new SpeechSynthesisUtterance(q.text);
      if (q.voice) utter.voice = q.voice;
      utter.lang = q.lang;
      utter.rate = q.rate;
      let done = false;
      const after = () => {
        if (done) return;
        done = true;
        next(i + 1);
      };
      utter.onend = after;
      utter.onerror = after;
      window.speechSynthesis.speak(utter);
    };
    next(0);
  }

  function speak(text: string, opts: SpeakOpts = {}) {
    if (text) speakParts([{ lang: "learning", text }], opts);
  }

  return { speak, speakParts, stop };
}

/**
 * A word or phrase that says itself when tapped. `say` is what is spoken when
 * it differs from what is shown; children replace the shown text.
 */
export function Say({ text, say, className, children }: { text: string; say?: string; className?: string; children?: ReactNode }) {
  const { accent } = useContext(VoiceContext);
  const { speak } = useSpeech();
  return (
    <button
      type="button"
      className={`say${className ? ` ${className}` : ""}`}
      lang={langOfAccent(accent)}
      onClick={() => speak(say ?? text)}
      title="Tap to hear it"
    >
      {children ?? text}
    </button>
  );
}
