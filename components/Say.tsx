"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { langOfAccent } from "../lib/language";
import { cloudLangFor } from "../lib/cloud-voice";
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

// The cloud voice plays through one audio element for the whole page. Phones
// only let a page play sound it started from a tap, so the element is
// unlocked with a moment of silence on the first tap anywhere, and every clip
// after that reuses it, including ones the tutor starts on its own.
let player: HTMLAudioElement | null = null;
// Set once the server says no cloud voice is configured, so later sentences
// go straight to the device voice instead of asking again.
let cloudOff = false;
// Frees the clips of whatever is speaking now, for stop() to call.
let releaseCurrent: (() => void) | null = null;

function silentWav(): string {
  const samples = 800;
  const b = new DataView(new ArrayBuffer(44 + samples));
  const str = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  b.setUint32(4, 36 + samples, true);
  str(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true);
  b.setUint32(28, 8000, true);
  b.setUint16(32, 1, true);
  b.setUint16(34, 8, true);
  str(36, "data");
  b.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) b.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }));
}

function getPlayer(): HTMLAudioElement {
  if (!player) player = new Audio();
  return player;
}

// Phones count a lifted finger or a click as permission to play, not the
// moment a finger lands, so all of those are listened for, and the listeners
// stay until the silence has actually played.
let unlocked = false;
if (typeof window !== "undefined") {
  const events = ["pointerdown", "touchend", "click", "keydown"] as const;
  let silence: string | null = null;
  const unlock = () => {
    if (unlocked) return;
    const p = getPlayer();
    if (!p.paused) return;
    silence ??= silentWav();
    p.src = silence;
    p.play().then(
      () => {
        unlocked = true;
        events.forEach((e) => window.removeEventListener(e, unlock, true));
      },
      () => {},
    );
  };
  events.forEach((e) => window.addEventListener(e, unlock, true));
}

/** A clip of one sentence in the cloud voice, or null to use the device voice. */
async function cloudClip(text: string, lang: string, rate: number): Promise<string | null> {
  if (cloudOff) return null;
  try {
    const res = await fetch("/api/voice", {
      method: "POST",
      // Past this, the device voice is better than silence.
      signal: AbortSignal.timeout(4000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang, rate }),
    });
    if (res.status === 404) cloudOff = true;
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch {
    return null;
  }
}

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
    releaseCurrent?.();
    releaseCurrent = null;
    if (player) {
      player.onended = null;
      player.onerror = null;
      player.pause();
    }
  }, []);

  // Leaving the page stops it mid-sentence.
  useEffect(() => stop, [stop]);

  const best = (list: SpeechSynthesisVoice[], tag: string) => [...list].sort((a, b) => rankVoice(b, tag) - rankVoice(a, tag))[0] ?? null;

  function speakParts(parts: SpokenPart[], opts: SpeakOpts = {}) {
    if (typeof window === "undefined") return;
    const device = "speechSynthesis" in window;
    stop();
    const mine = speaking;
    const learning = (voice && voices.find((v) => v.name === voice)) || best(voices, accent);
    const explaining = best(english, "en-US");
    // One sentence at a time: Chrome goes quiet partway through a long one.
    const queue = parts.flatMap((p) =>
      sentences(p.text).map((text) => ({
        ...(p.lang === "en"
          ? { text, voice: explaining, lang: explaining?.lang ?? "en-US", rate: ENGLISH_RATE }
          : { text, voice: learning, lang: learning?.lang ?? accent, rate: opts.rate ?? NORMAL_RATE }),
        cloud: cloudLangFor(p.lang, accent),
      })),
    );
    // Each cloud clip is asked for once, and the next one while this one plays.
    const clips = new Map<number, Promise<string | null>>();
    const clip = (i: number) => {
      const q = queue[i];
      if (!q?.cloud || cloudOff) return Promise.resolve(null);
      if (!clips.has(i)) clips.set(i, cloudClip(q.text, q.cloud, q.rate));
      return clips.get(i)!;
    };
    const release = () => {
      clips.forEach((p) => p.then((u) => u && URL.revokeObjectURL(u)));
      clips.clear();
    };
    releaseCurrent = release;

    const next = async (i: number) => {
      if (mine !== speaking) return release();
      if (i >= queue.length) {
        release();
        opts.onEnd?.();
        return;
      }
      const q = queue[i];
      let done = false;
      const after = () => {
        if (done) return;
        done = true;
        void next(i + 1);
      };
      // A failed clip can report through both play() and the error event.
      let fellBack = false;
      const onDevice = () => {
        if (mine !== speaking || done || fellBack) return;
        fellBack = true;
        if (!device) return after();
        const utter = new SpeechSynthesisUtterance(q.text);
        if (q.voice) utter.voice = q.voice;
        utter.lang = q.lang;
        utter.rate = q.rate;
        utter.onend = after;
        utter.onerror = after;
        window.speechSynthesis.speak(utter);
      };

      // Speech with no cloud voice starts at once, still inside the tap that
      // asked for it, which is what lets a phone's own voice speak.
      if (!q.cloud || cloudOff) return onDevice();
      const url = await clip(i);
      void clip(i + 1);
      if (mine !== speaking) return release();
      if (!url) return onDevice();
      const p = getPlayer();
      p.onended = after;
      p.onerror = onDevice;
      p.src = url;
      p.play().catch(onDevice);
    };
    void next(0);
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
