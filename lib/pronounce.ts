// Microsoft's pronunciation checker: she says the phrase she was asked for,
// and each word comes back scored against how a Brazilian says it.
// Uses the same Speech key as the voice. With no key, there is no check.

export type Grade = "good" | "close" | "off";
export type WordScore = { word: string; score: number; grade: Grade };
export type Assessment = { score: number; words: WordScore[] };

export const MAX_PRONOUNCE_TEXT = 200;
/** About fifteen seconds of 16 kHz 16-bit audio. */
export const MAX_PRONOUNCE_BYTES = 500_000;

export class PronounceInputError extends Error {}

/** A skipped or mispronounced word is off whatever its score says. */
export function gradeWord(score: number, error: string): Grade {
  if (error === "Omission" || error === "Mispronunciation") return "off";
  if (score >= 80) return "good";
  if (score >= 60) return "close";
  return "off";
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Microsoft's answer as scores, or null when it heard nothing it could grade. */
export function parseAssessment(json: unknown): Assessment | null {
  if (!json || typeof json !== "object") return null;
  const r = json as { RecognitionStatus?: string; NBest?: unknown[] };
  if (r.RecognitionStatus !== "Success" || !Array.isArray(r.NBest) || !r.NBest[0]) return null;
  const best = r.NBest[0] as Record<string, unknown> & { PronunciationAssessment?: Record<string, unknown>; Words?: unknown[] };
  const score = num(best.PronScore) ?? num(best.PronunciationAssessment?.PronScore) ?? num(best.AccuracyScore);
  if (score === null) return null;
  const words: WordScore[] = [];
  for (const w of Array.isArray(best.Words) ? best.Words : []) {
    const x = w as Record<string, unknown> & { PronunciationAssessment?: Record<string, unknown> };
    const error = String(x.ErrorType ?? x.PronunciationAssessment?.ErrorType ?? "None");
    if (error === "Insertion" || typeof x.Word !== "string") continue;
    const s = Math.round(num(x.AccuracyScore) ?? num(x.PronunciationAssessment?.AccuracyScore) ?? 0);
    words.push({ word: x.Word, score: s, grade: gradeWord(s, error) });
  }
  return { score: Math.round(score), words };
}

/** The phrase to grade against, from the request's query string. */
export function parsePronounceQuery(q: URLSearchParams): { text: string } {
  const text = (q.get("text") ?? "").trim();
  if (!text || text.length > MAX_PRONOUNCE_TEXT) throw new PronounceInputError("bad text");
  return { text };
}

type Deps = { env?: Record<string, string | undefined>; fetch?: typeof fetch };

/** Scores her recording of `text`. Null when no key is set. Throws when Microsoft fails. */
export async function assessPronunciation(req: { audio: ArrayBuffer; text: string }, deps: Deps = {}): Promise<Assessment | null> {
  const env = deps.env ?? process.env;
  const key = env.AZURE_SPEECH_KEY;
  const region = env.AZURE_SPEECH_REGION;
  if (!key || !region) return null;
  if (!/^[a-z0-9]+$/i.test(region)) throw new Error("bad region setting");
  const settings = { ReferenceText: req.text, GradingSystem: "HundredMark", Granularity: "Word", Dimension: "Comprehensive", EnableMiscue: true };
  const res = await (deps.fetch ?? fetch)(
    `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=pt-BR&format=detailed`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
        Accept: "application/json",
        "Pronunciation-Assessment": Buffer.from(JSON.stringify(settings), "utf8").toString("base64"),
      },
      body: req.audio,
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!res.ok) throw new Error(`Azure pronunciation returned ${res.status}`);
  return parseAssessment(await res.json());
}
