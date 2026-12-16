"use client";

import { useEffect, useRef, useState } from "react";
import type { Assessment } from "../lib/pronounce";
import { downsample, encodeWav } from "../lib/wav";
import { SLOW_RATE, useSpeech } from "./Say";

// "Check how I say it" under the phrase she was asked for: records her saying
// it, has Microsoft score each word, and lets her tap a weak word to hear it
// slowly. Separate from answering the tutor, so a check never counts as her
// answer.

const RATE = 16000;
const LIMIT_MS = 10_000;

type State =
  | { at: "idle" }
  | { at: "recording" }
  | { at: "checking" }
  | { at: "result"; result: Assessment }
  | { at: "problem"; message: string };

type Rec = { stop: () => Promise<Float32Array | null>; rate: number };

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
  node.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  source.connect(node);
  node.connect(ctx.destination);
  let stopped = false;
  return {
    rate: ctx.sampleRate,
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
      return all;
    },
  };
}

const PROBLEMS: Record<number, string> = {
  404: "The pronunciation check isn't set up yet.",
  429: "That's all the checks for today. They come back tomorrow.",
};

export function PronounceCheck({ text, onStart }: { text: string; onStart?: () => void }) {
  const [state, setState] = useState<State>({ at: "idle" });
  const rec = useRef<Rec | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { speak } = useSpeech();

  // Leaving, or a new phrase, drops any recording in progress.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      void rec.current?.stop();
      rec.current = null;
    },
    [text],
  );

  async function start() {
    onStart?.();
    try {
      rec.current = await record();
      setState({ at: "recording" });
      timer.current = setTimeout(() => void finish(), LIMIT_MS);
    } catch {
      setState({ at: "problem", message: "Couldn't use the microphone. Allow it for this site and try again." });
    }
  }

  async function finish() {
    clearTimeout(timer.current);
    const r = rec.current;
    rec.current = null;
    if (!r) return;
    setState({ at: "checking" });
    const samples = await r.stop();
    if (!samples || samples.length < r.rate / 4) {
      setState({ at: "problem", message: "That was too short to hear. Try again." });
      return;
    }
    try {
      const res = await fetch(`/api/pronounce?text=${encodeURIComponent(text)}`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: encodeWav(downsample(samples, r.rate, RATE), RATE),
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
