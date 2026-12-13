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

/** Says things in the student's language. `onEnd` runs once it has finished, not when it was interrupted. */
export function useSpeech(): { speak: (text: string, opts?: { rate?: number; onEnd?: () => void }) => void; stop: () => void } {
  const { accent, voice } = useContext(VoiceContext);
  const voices = useVoices(accent);
  const turn = useRef(0);

  const stop = useCallback(() => {
    turn.current++;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // Leaving the page stops it mid-sentence.
  useEffect(() => stop, [stop]);

  function speak(text: string, opts: { rate?: number; onEnd?: () => void } = {}) {
    if (!text || typeof window === "undefined") return;
    if (!("speechSynthesis" in window)) {
      opts.onEnd?.();
      return;
    }
    stop();
    const mine = turn.current;
    const chosen =
      (voice && voices.find((v) => v.name === voice)) || [...voices].sort((a, b) => rankVoice(b, accent) - rankVoice(a, accent))[0] || null;
    // One sentence at a time: Chrome goes quiet partway through a long one.
    const parts = sentences(text);
    const next = (i: number) => {
      if (mine !== turn.current) return;
      if (i >= parts.length) {
        opts.onEnd?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(parts[i]);
      if (chosen) utter.voice = chosen;
      utter.lang = chosen ? chosen.lang : accent;
      utter.rate = opts.rate ?? NORMAL_RATE;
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

  return { speak, stop };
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
