// A natural voice from Azure for the tutor, in place of the voices a device
// happens to have installed. Brazilian Portuguese and the English that
// explains it only: Spanish keeps the device voice each student picked.
// With no key set this does nothing and the browser voice is used, as before.

const VOICES: Record<string, string> = {
  "pt-BR": "pt-BR-FranciscaNeural",
  "en-US": "en-US-AvaNeural",
};

export const MAX_VOICE_TEXT = 500;

export type VoiceRequest = { text: string; lang: string; rate: number };

export class VoiceInputError extends Error {}

/** The Azure voice for a language, or null when it stays on the device voice. */
export function cloudVoiceFor(lang: string): string | null {
  return VOICES[lang] ?? null;
}

/**
 * Which cloud voice a stretch of speech uses, or null for the device voice.
 * Only a Portuguese student's speech goes to the cloud, her English included,
 * so the two voices of one lesson come from the same place.
 */
export function cloudLangFor(part: "en" | "learning", accent: string): string | null {
  if (accent !== "pt-BR") return null;
  return part === "en" ? "en-US" : "pt-BR";
}

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** SSML for one sentence. `rate` is the browser's scale, where 1 is normal speed. */
export function ssmlFor(text: string, lang: string, rate: number): string {
  const voice = cloudVoiceFor(lang);
  if (!voice) throw new VoiceInputError("no cloud voice for " + lang);
  const pct = Math.round((rate - 1) * 100);
  const r = `${pct >= 0 ? "+" : ""}${pct}%`;
  return (
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'>` +
    `<voice name='${voice}'><prosody rate='${r}'>${escapeXml(text)}</prosody></voice></speak>`
  );
}

/** Checks a request body from the browser. */
export function parseVoiceRequest(body: unknown): VoiceRequest {
  if (!body || typeof body !== "object") throw new VoiceInputError("bad body");
  const { text, lang, rate } = body as Record<string, unknown>;
  if (typeof text !== "string" || typeof lang !== "string") throw new VoiceInputError("bad fields");
  const t = text.trim();
  if (!t || t.length > MAX_VOICE_TEXT) throw new VoiceInputError("bad text");
  if (!cloudVoiceFor(lang)) throw new VoiceInputError("bad lang");
  const n = typeof rate === "number" && Number.isFinite(rate) ? rate : 1;
  return { text: t, lang, rate: Math.min(1.5, Math.max(0.5, n)) };
}

/** Whether a cloud voice is set up at all. */
export function cloudVoiceConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION);
}

type Deps = { env?: Record<string, string | undefined>; fetch?: typeof fetch };

/** MP3 bytes for one sentence, or null when no key is configured. Throws when Azure fails. */
export async function synthesize(req: VoiceRequest, deps: Deps = {}): Promise<ArrayBuffer | null> {
  const env = deps.env ?? process.env;
  const key = env.AZURE_SPEECH_KEY;
  const region = env.AZURE_SPEECH_REGION;
  if (!key || !region) return null;
  if (!/^[a-z0-9]+$/i.test(region)) throw new Error("bad region setting");
  const res = await (deps.fetch ?? fetch)(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "hablamos",
    },
    body: ssmlFor(req.text, req.lang, req.rate),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Azure speech returned ${res.status}`);
  return res.arrayBuffer();
}

export class VoiceCapError extends Error {}

/** About four or five lessons a day; a lesson speaks three to five thousand characters. */
const DEFAULT_DAILY_CHARS = 20_000;

/**
 * Counts a sentence against the student's daily allowance before it is spoken,
 * and throws VoiceCapError once she is over it, so the browser voice takes over.
 * `add` adds to today's count and returns the new total.
 */
export async function chargeVoice(
  userId: string,
  chars: number,
  deps: { add: (userId: string, day: string, chars: number) => Promise<number>; env?: Record<string, string | undefined> },
): Promise<void> {
  const env = deps.env ?? process.env;
  const n = Number(env.VOICE_DAILY_CHARS);
  const cap = Number.isFinite(n) && n > 0 ? n : DEFAULT_DAILY_CHARS;
  const total = await deps.add(userId, new Date().toISOString().slice(0, 10), chars);
  if (total > cap) throw new VoiceCapError();
}
