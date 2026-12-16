"use client";

import { useEffect, useRef, useState } from "react";
import type { Assessment } from "../lib/pronounce";
import { downsample, encodeWav, trueRate } from "../lib/wav";
import { SLOW_RATE, useSpeech } from "./Say";

// "Check how I say it" under the phrase she was asked for: records her saying
// it, has Microsoft score each word, and lets her tap a weak word to hear it
// slowly. Separate from answering the tutor, so a check never counts as her
// answer.

const RATE = 16000;
const LIMIT_MS = 10_000;

type State =
  | { at: "idle" }
  | { at: "starting" }
  | { at: "recording" }
  | { at: "checking" }
  | { at: "result"; result: Assessment }
  | { at: "problem"; message: string };

type Rec = { stop: () => Promise<{ samples: Float32Array; rate: number } | null> };


async function record(): Promise<Rec> {
  // Made before anything is awaited, so it still counts as part of the tap: a
  // phone keeps audio made later switched off.
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const resumed = ctx.resume();
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    await resumed;
  } catch (e) {
    await ctx.close().catch(() => {});
    throw e;
  }
  const source = ctx.createMediaStreamSource(stream);
  // Deprecated, but it is the one way to read raw samples that every phone has without a separate script file.
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const chunks: Float32Array[] = [];
  let first = 0;
  let last = 0;
  node.onaudioprocess = (e) => {
    last = performance.now();
    if (!first) first = last;
    chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  };
  source.connect(node);
  node.connect(ctx.destination);
  let stopped = false;
  return {
    async stop() {
      if (stopped) return null;
      stopped = true;
      node.onaudioprocess = null;
      source.disconnect();
      node.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      await ctx.close().catch(() => {});
      const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      // From the first chunk's arrival to the last's is the time the chunks after the first took.
      const seconds = (last - first) / 1000;
      const counted = all.length - (chunks[0]?.length ?? 0);
      return { samples: all, rate: trueRate(ctx.sampleRate, counted, seconds) };
    },
  };
}

const PROBLEMS: Record<number, string> = {
  404: "The pronunciation check isn't set up yet.",
  429: "That's all the checks for today.",
};

export function PronounceCheck({
  text,
  onStart,
  onRecording,
}: {
  text: string;
  onStart?: () => void;
  /** True from the tap until the recording stops, so the lesson keeps quiet meanwhile. */
  onRecording?: (on: boolean) => void;
}) {
  const [state, setState] = useState<State>({ at: "idle" });
  const rec = useRef<Rec | null>(null);
  const gone = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { speak } = useSpeech();

  // Leaving, or a new phrase, drops any recording in progress.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(timer.current);
      void rec.current?.stop();
      rec.current = null;
      onRecording?.(false);
    };
    // onRecording is a state setter from the lesson; only a new phrase or leaving should reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  async function start() {
    if (state.at === "starting" || state.at === "recording" || state.at === "checking") return;
    setState({ at: "starting" });
    onRecording?.(true);
    onStart?.();
    try {
      const r = await record();
      // Gone while the permission prompt was up: close the mic at once, check nothing.
      if (gone.current) {
        void r.stop();
        return;
      }
      rec.current = r;
      setState({ at: "recording" });
      timer.current = setTimeout(() => void finish(), LIMIT_MS);
    } catch {
      onRecording?.(false);
      if (!gone.current) setState({ at: "problem", message: "Couldn't use the microphone. Allow it for this site and try again." });
    }
  }

  async function finish() {
    clearTimeout(timer.current);
    const r = rec.current;
    rec.current = null;
    if (!r) return;
    setState({ at: "checking" });
    const got = await r.stop();
    onRecording?.(false);
    if (gone.current) return;
    if (!got || got.samples.length < got.rate / 4) {
      setState({ at: "problem", message: "That was too short to hear. Try again." });
      return;
    }
    try {
      const res = await fetch(`/api/pronounce?text=${encodeURIComponent(text)}`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: encodeWav(downsample(got.samples, got.rate, RATE), RATE),
      });
      if (!res.ok) {
        setState({ at: "problem", message: PROBLEMS[res.status] ?? "Couldn't check that just now. Try again." });
        return;
      }
      const body = (await res.json()) as { heard: boolean } & Partial<Assessment>;
      if (!body.heard || !body.words) setState({ at: "problem", message: "Didn't hear the phrase. Try again, a little closer." });
      else setState({ at: "result", result: { score: body.score ?? 0, words: body.words } });
    } catch {
      setState({ at: "problem", message: "Couldn't check that just now. Try again." });
    }
  }

  if (state.at === "starting") return <div className="pron"><p className="pron-live">Opening the microphone...</p></div>;
  if (state.at === "recording")
    return (
      <div className="pron">
        <p className="pron-live">Say it now...</p>
        <button type="button" className="btn danger wide" onClick={() => void finish()}>
          Done
        </button>
      </div>
    );

  return (
    <div className="pron">
      {state.at === "checking" && <p className="pron-live">Checking...</p>}
      {state.at === "problem" && <p className="pron-note">{state.message}</p>}
      {state.at === "result" && (
        <div className="pron-result" aria-live="polite">
          <p className="pron-score">
            <span className="field-label">How you said it</span> {state.result.score} / 100
          </p>
          <p className="pron-words">
            {state.result.words.map((w, i) => (
              <button
                key={i}
                type="button"
                lang="pt"
                className={`pron-word ${w.grade}`}
                title={`${w.score} / 100. Tap to hear it slowly`}
                onClick={() => speak(w.word, { rate: SLOW_RATE })}
              >
                {w.word}
              </button>
            ))}
          </p>
          {state.result.words.some((w) => w.grade !== "good") ? (
            <p className="pron-note">Tap a word in red or gold to hear it slowly, then try again.</p>
          ) : (
            <p className="pron-note">Every word sounded right.</p>
          )}
        </div>
      )}
      {state.at !== "checking" && (
        <button type="button" className="link link-mono" onClick={() => void start()}>
          {state.at === "result" ? "Check again" : "Check how I say it"}
        </button>
      )}
    </div>
  );
}
