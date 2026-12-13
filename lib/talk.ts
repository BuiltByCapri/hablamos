// The call: what the tutor is told, and what comes back. The prompt is built
// here on the server from the student's own language, words and choices, so
// nothing the browser sends reaches it except the conversation itself.
import { ClaudeUpstreamError, type ClaudeArgs } from "./claude";
import { isLang, LANGUAGES, type Lang } from "./language";
import { lessonByNumber, type ListeningLesson } from "./portuguese/lessons";
import { LEVELS, SCENES, type LevelId, type SceneId } from "./scenes";

export type Turn = { role: "user" | "assistant"; content: string };
export type TalkInput = { lang: Lang; scene: SceneId; lesson: ListeningLesson | null; level: LevelId; turns: Turn[] };

export class TalkInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TalkInputError";
  }
}

const MAX_TURNS = 40;
const MAX_CHARS = 1000;

/** What the browser sent, checked. The conversation is the tutor's line, hers, and so on, ending on hers; empty when the call is starting. */
export function validateTalkInput(body: unknown): TalkInput {
  if (typeof body !== "object" || body === null) throw new TalkInputError("body must be an object");
  const b = body as Record<string, unknown>;
  const scene = SCENES.find((s) => s.id === b.scene);
  const level = LEVELS.find((l) => l.id === b.level);
  if (!scene) throw new TalkInputError("scene is not valid");
  if (!level) throw new TalkInputError("level is not valid");
  const lesson = b.lesson === undefined || b.lesson === null ? null : lessonByNumber(Number(b.lesson));
  if (!lesson && b.lesson !== undefined && b.lesson !== null) throw new TalkInputError("lesson is not valid");
  if (!isLang(b.lang) || (lesson && b.lang !== "pt")) throw new TalkInputError("language is not valid");
  if (!Array.isArray(b.turns)) throw new TalkInputError("turns must be a list");
  const turns = b.turns.map((t, i): Turn => {
    const role = i % 2 === 0 ? "assistant" : "user";
    const content = t && typeof t === "object" && t.role === role && typeof t.content === "string" ? t.content.trim() : "";
    if (!content) throw new TalkInputError("turns are out of order or empty");
    return { role, content: content.slice(0, MAX_CHARS) };
  });
  if (turns.length % 2 !== 0) throw new TalkInputError("the last turn must be the student's");
  // Keep the recent part, still starting on the tutor's line.
  return { lang: b.lang, scene: scene.id, level: level.id, lesson, turns: turns.slice(-MAX_TURNS) };
}

const DIALECT: Record<string, string> = {
  "es-MX": "Mexican Spanish: tú and ustedes, Mexican vocabulary",
  "es-ES": "the Spanish of Spain: tú, vosotros, vocabulary from Spain",
  "pt-BR":
    "Brazilian Portuguese as spoken in São Paulo: você, a gente, everyday spoken grammar (tá, né, pra). Never European Portuguese",
};

/**
 * The current focus, when it belongs in a call in `lang`. A profile has one,
 * so a tutor's counts only for the language they teach. One the student set
 * says nothing about which, so it goes with Spanish, where it has always been.
 */
export function focusFor(
  lang: Lang,
  profile: { focus: string | null; focus_updated_by: string | null },
  studentId: string,
  links: { tutor_id: string; language: string }[],
): string | null {
  const by = profile.focus_updated_by;
  const taught = by && by !== studentId ? links.find((l) => l.tutor_id === by)?.language : undefined;
  return (taught ?? "es") === lang ? profile.focus : null;
}

export type TalkContext = { lang: Lang; accent: string; name: string | null; focus: string | null; words: { text: string; meaning: string }[] };

export function buildTalkPrompt(ctx: TalkContext, input: Pick<TalkInput, "scene" | "lesson" | "level">): string {
  const name = LANGUAGES[ctx.lang].fullName;
  const scene = SCENES.find((s) => s.id === input.scene)!;
  const level = LEVELS.find((l) => l.id === input.level)!;
  const lines = [
    `You are a warm, patient ${name} tutor on a voice call with an English speaker who is learning. Speak ${DIALECT[ctx.accent] ?? name}.`,
    "",
    "HOW THEY REACH YOU",
    "Their lines come from speech recognition or a phone keyboard. Missing accents, punctuation, capital letters and small transcription slips are not mistakes. Never mention or correct them. If a line makes no sense, say you didn't catch it and ask again more simply.",
    "",
    "HOW TO TALK",
    `- Their level: ${level.prompt}`,
    "- End with exactly one simple question or prompt, so they always have something to answer.",
    "- React to what they said before moving on. Be a person, not a quiz.",
    "- When they get something wrong, use the right form naturally in your own reply, and put the correction in `correction`.",
    `- When they speak English, answer in ${name} and give them the ${name} for what they said in \`correction\`.`,
    "- Take the grammatical gender they use for themselves and use it too.",
    "- Your reply is read aloud: no emoji, no lists, no stage directions, no English.",
    "",
    `SCENE: ${scene.prompt} Stay in the scene, and let it move forward instead of circling.`,
  ];
  if (ctx.lang === "pt")
    lines.push(
      "",
      "They also know some Spanish, and Spanish will leak in (muy for muito, pero for mas, gracias for obrigado). That is the mistake most worth correcting.",
    );
  if (input.lesson)
    lines.push(
      "",
      `They have just listened to this dialog, "${input.lesson.title}". Talk about the same situation, use its words, and get them to use them:`,
      ...input.lesson.lines.map((l) => `${l.who}: ${l.pt}`),
    );
  if (ctx.focus) lines.push("", `What they are working on right now: ${ctx.focus.slice(0, 300)}`);
  if (ctx.words.length)
    lines.push(
      "",
      "Words from their own cards. Bring a few in where they fit, never all at once:",
      ctx.words.map((w) => `${w.text} (${w.meaning})`).join("; "),
    );
  if (ctx.name) lines.push("", `Their name: ${ctx.name.slice(0, 60)}`);
  lines.push(
    "",
    "Answer by calling the reply tool.",
    "- `correction` is null unless they made a real mistake of grammar or word choice, or used English or the wrong language. One correction at most, the most useful one. Never praise there.",
    "- `better` is the whole phrase as they should say it, short enough for a flashcard.",
    "- `hint` is one natural thing they could say next, at their level.",
  );
  return lines.join("\n");
}

export const REPLY_TOOL: ClaudeArgs["tool"] = {
  name: "reply",
  description: "Say your next line on the call.",
  input_schema: {
    type: "object",
    properties: {
      reply: { type: "string", description: "Your line, in the language they are learning. Read aloud." },
      reply_en: { type: "string", description: "Your line in English." },
      correction: {
        type: ["object", "null"],
        properties: {
          better: { type: "string", description: "The phrase as they should say it, in the language they are learning." },
          better_en: { type: "string", description: "What that phrase means in English." },
          why: { type: "string", description: "One short, kind sentence in English on what to change and why." },
        },
        required: ["better", "better_en", "why"],
      },
      hint: {
        type: "object",
        properties: { text: { type: "string" }, en: { type: "string" } },
        required: ["text", "en"],
        description: "Something they could say next, with its English.",
      },
    },
    required: ["reply", "reply_en", "correction", "hint"],
  },
};

export type Correction = { better: string; betterEn: string; why: string };
export type TalkReply = { reply: string; replyEn: string; correction: Correction | null; hint: { text: string; en: string } | null };

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const bare = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();

/** Checks what the model sent back. A correction that only adds accents or punctuation to what she said is dropped. */
export function cleanReply(raw: unknown, said: string | null): TalkReply {
  const r = (raw ?? {}) as Record<string, unknown>;
  const reply = str(r.reply);
  if (!reply) throw new ClaudeUpstreamError("Reply was empty");
  const c = (r.correction ?? null) as Record<string, unknown> | null;
  const better = str(c?.better);
  const betterEn = str(c?.better_en);
  const h = (r.hint ?? null) as Record<string, unknown> | null;
  return {
    reply,
    replyEn: str(r.reply_en),
    correction: said && better && betterEn && bare(better) !== bare(said) ? { better, betterEn, why: str(c?.why) } : null,
    hint: str(h?.text) ? { text: str(h?.text), en: str(h?.en) } : null,
  };
}

/** The messages to send. The call opens on an instruction, since she hasn't spoken yet. */
export function talkMessages(turns: Turn[]): ClaudeArgs["messages"] {
  return [{ role: "user", content: "(The call has just connected and they haven't said anything yet. Greet them and open the scene.)" }, ...turns];
}

/** Up to `max` of her words for the tutor to use: the ones she keeps missing, then the newest. */
export function wordsForCall<I extends { id: string; kind: string; text: string; meaning: string; created_at: string }>(
  items: I[],
  revisitIds: string[],
  max = 30,
): { text: string; meaning: string }[] {
  const rank = new Map(revisitIds.map((id, n) => [id, n]));
  return items
    .filter((i) => i.kind !== "grammar")
    .sort((a, b) => (rank.get(a.id) ?? items.length) - (rank.get(b.id) ?? items.length) || b.created_at.localeCompare(a.created_at))
    .slice(0, max)
    .map((i) => ({ text: i.text.slice(0, 120), meaning: i.meaning.slice(0, 120) }));
}
