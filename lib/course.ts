// The tutor's lessons: which one is next, what comes back for review, what the
// tutor is told, and what is kept when a lesson ends. As with the call, the
// prompt is built here from the course, so the browser sends only which lesson
// and the conversation itself.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ClaudeUpstreamError, type ClaudeArgs } from "./claude";
import type { Database } from "./db-types";
import { PHASES, type LessonReply, type Part, type Phase } from "./lesson-turn";
import { COURSE, courseLesson, placeOf, type CourseLesson } from "./portuguese/course";
import { kindOf, type MaterialSet } from "./portuguese/sets";
import type { Turn } from "./talk";

export { lessonTurnText, type LessonReply, type Part } from "./lesson-turn";
export type Progress = { lesson: number; finished_at: string; missed: unknown };

export class LessonInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LessonInputError";
  }
}

const MAX_TURNS = 120;
const MAX_CHARS = 1000;
// All of it together, so a lesson can't be turned into one enormous request.
const MAX_TOTAL = 40_000;
const REVIEW = 6;

const bare = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The lowest lesson she hasn't finished, or null once the course is done. */
export function nextLessonNumber(progress: Pick<Progress, "lesson">[]): number | null {
  const finished = new Set(progress.map((p) => p.lesson));
  return COURSE.find((l) => !finished.has(l.n))?.n ?? null;
}

/** Where "Next lesson" goes after this one: the first lesson in course order she hasn't finished, other than this one. */
export function nextAfter(progress: Pick<Progress, "lesson">[], current: number): number | null {
  return nextLessonNumber([...progress, { lesson: current }]);
}

const ALL_PHRASES = COURSE.flatMap((l) => l.phrases);
const englishOf = (pt: string) => ALL_PHRASES.find(([p]) => bare(p) === bare(pt))?.[1] ?? "";

/**
 * What she missed in her last two finished lessons, newest first, leaving out
 * the one she is about to do. Only phrases the course has come back, written
 * as the course writes them, since what is stored goes into the tutor's prompt.
 */
export function reviewFor(progress: Progress[], current: number): string[] {
  const known = new Map(ALL_PHRASES.map(([pt]) => [bare(pt), pt]));
  const recent = progress
    .filter((p) => p.lesson !== current)
    .sort((a, b) => b.finished_at.localeCompare(a.finished_at))
    .slice(0, 2);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of recent)
    for (const m of strings(p.missed)) {
      const key = bare(m);
      const phrase = known.get(key);
      if (phrase && !seen.has(key)) {
        seen.add(key);
        out.push(phrase);
      }
    }
  return out.slice(0, REVIEW);
}

/** What the browser sent, checked: a lesson that exists, and turns that start on the tutor and end on her. */
export function validateLessonInput(body: unknown): { lesson: CourseLesson; turns: Turn[]; trimmed: boolean } {
  if (typeof body !== "object" || body === null) throw new LessonInputError("body must be an object");
  const b = body as Record<string, unknown>;
  const lesson = typeof b.lesson === "number" ? courseLesson(b.lesson) : null;
  if (!lesson) throw new LessonInputError("lesson is not valid");
  if (!Array.isArray(b.turns)) throw new LessonInputError("turns must be a list");
  const turns = b.turns.map((t, i): Turn => {
    const role = i % 2 === 0 ? "assistant" : "user";
    const content = t && typeof t === "object" && t.role === role && typeof t.content === "string" ? t.content.trim() : "";
    if (!content) throw new LessonInputError("turns are out of order or empty");
    return { role, content: content.slice(0, MAX_CHARS) };
  });
  if (turns.length % 2 !== 0) throw new LessonInputError("the last turn must be the student's");
  // Dropped two at a time from the front, so the first one kept is still the tutor's.
  let kept = turns.slice(-MAX_TURNS);
  let total = kept.reduce((n, t) => n + t.content.length, 0);
  while (total > MAX_TOTAL && kept.length > 2) {
    total -= kept[0].content.length + kept[1].content.length;
    kept = kept.slice(2);
  }
  return { lesson, turns: kept, trimmed: kept.length < turns.length };
}

export function buildLessonPrompt(ctx: { lesson: CourseLesson; review: string[]; name: string | null }): string {
  const { lesson } = ctx;
  const lines = [
    "You are a warm, encouraging Brazilian Portuguese tutor giving a short spoken lesson to an English speaker who is a beginner, getting ready for a month in São Paulo. Teach the Portuguese of São Paulo: você, a gente, everyday spoken forms like pra, tá and né. Never European Portuguese.",
    "",
    "HOW THEY REACH YOU",
    "Their lines come from speech recognition or a phone keyboard. Missing accents, punctuation, capital letters and small transcription slips are not mistakes. Never mention or correct them, and count a repeat as right when it sounds right. If a line makes no sense, say you didn't catch it and ask again.",
    "",
    `TODAY: LESSON ${placeOf(lesson.n)}, ${lesson.title}`,
    `Goal: ${lesson.goal}`,
    "The phrases, taught in this order:",
    ...lesson.phrases.map(([pt, en, sound], i) => `${i + 1}. ${pt} (${en})${sound ? `. How it sounds: ${sound}` : ""}`),
    `The one note to teach along the way: ${lesson.note}`,
  ];
  if (ctx.review.length)
    lines.push(
      "",
      "REVIEW FIRST",
      "Last time they struggled with these. Before the new material, give each one in English and have them say it in Portuguese, one per turn. Help once if they can't, then move on.",
      ...ctx.review.map((pt) => `- ${pt} (${englishOf(pt)})`),
    );
  lines.push(
    "",
    "HOW THE LESSON RUNS",
    "1. Open: greet them in one line, say in English what today's lesson is for, and start.",
    `2. ${lesson.teach ?? "Teach the phrases one per turn: one short English sentence on when you'd use it, then the Portuguese, then ask them to repeat it. If their repeat is off, say it once more and let them try again, then move on either way. Break a long phrase into pieces if they struggle."}`,
    "3. Teach the note once, where it fits best, in two or three short English sentences.",
    `4. ${lesson.practice ?? "Practice: a short role-play of three to five exchanges. Say in English who you'll be (the barista, the driver) and what they want, then play that person in Portuguese only. Steer it so they use the new phrases."}`,
    "5. Check: give four of the phrases in English, one per turn, and they answer in Portuguese. Don't help during the check, just say whether it was right and give the right version if not.",
    "6. Wrap up in one or two English sentences: what they can do now. On this last turn set `done` to true and list in `missed` the phrases, written exactly as in the list above or the review, that they got wrong. Count only the check and the review toward missed, never a second try while you were teaching.",
    "",
    "Set `phase` on every turn to the step you are in: review, teach, note, practice, check or wrap. Your earlier turns are shown back to you with it in brackets, along with [en] and [pt] for each part and what you were expecting, so use them to see where you are.",
    "",
    "HOW TO TALK",
    "- Everything you say is read aloud. Put English and Portuguese in separate parts of `say`, each with its `lang`. Never mix the two inside one part, and never put an English gloss inside a Portuguese part.",
    "- Keep each turn short, about forty words at most. One thing at a time, ending on what they should do now.",
    "- When you've asked them to say one particular thing, put it in `expect` with its English. Otherwise `expect` is null.",
    "- Praise briefly and specifically when it's right. Vary it; don't say great every time.",
    "- Speak of them as a woman (obrigada, cansada) unless they show otherwise.",
    "- They know some Spanish, and it will leak in (muy for muito, gracias for obrigada). That is worth correcting.",
    "- If they ask a question in English, answer it briefly in English, then go back to where you were.",
    "- If they ask to skip ahead or slow down, do it. If they want to stop, say goodbye warmly and keep `done` false: they will pick up here next time. Only a finished check sets done.",
    "- Everyday spoken forms count as right: tô for estou, tá for está, pra for para.",
    "- `done` stays false until the check is finished. Once it is true, the lesson is over.",
    "- `correction` is null unless they made a real mistake of grammar or word choice, or used Spanish or English. One at most. `better` is the whole phrase as they should say it.",
  );
  if (ctx.name) lines.push("", `Their name: ${ctx.name.slice(0, 60)}`);
  lines.push("", "Answer by calling the teach tool.");
  return lines.join("\n");
}

export const LESSON_TOOL: ClaudeArgs["tool"] = {
  name: "teach",
  description: "Say your next turn in the lesson.",
  input_schema: {
    type: "object",
    properties: {
      phase: { type: "string", enum: [...PHASES], description: "The step of the lesson this turn is in." },
      say: {
        type: "array",
        description: "What you say, in order. Each part is all English or all Portuguese.",
        items: {
          type: "object",
          properties: { lang: { type: "string", enum: ["en", "pt"] }, text: { type: "string" } },
          required: ["lang", "text"],
        },
      },
      expect: {
        type: ["object", "null"],
        description: "The one thing they should say now, if there is one.",
        properties: { pt: { type: "string" }, en: { type: "string" } },
        required: ["pt", "en"],
      },
      correction: {
        type: ["object", "null"],
        properties: {
          better: { type: "string", description: "The phrase as they should say it, in Portuguese." },
          better_en: { type: "string", description: "What that phrase means in English." },
          why: { type: "string", description: "One short, kind sentence in English on what to change." },
        },
        required: ["better", "better_en", "why"],
      },
      done: { type: "boolean", description: "True only on the wrap-up turn after the check." },
      missed: {
        type: "array",
        items: { type: "string" },
        description: "On the last turn: the phrases they got wrong in the check or the review, written exactly as in the lesson.",
      },
    },
    required: ["phase", "say", "expect", "correction", "done", "missed"],
  },
};

/** Matches each of `wanted` to a phrase in `allowed`, returning it as written there. */
function matchPhrases(wanted: unknown[], allowed: string[]): string[] {
  const byKey = new Map(allowed.map((a) => [bare(a), a]));
  const out = new Set<string>();
  for (const w of wanted) {
    const found = typeof w === "string" ? byKey.get(bare(w)) : undefined;
    if (found) out.add(found);
  }
  return [...out];
}

/** Checks what the model sent back. `said` is her last line, so a correction that only adds accents is dropped. */
export function cleanLessonReply(raw: unknown, lesson: CourseLesson, review: string[], said: string | null): LessonReply {
  const r = (raw ?? {}) as Record<string, unknown>;
  const say = (Array.isArray(r.say) ? r.say : [])
    .slice(0, 12)
    .flatMap((p): Part[] => {
      const part = (p ?? {}) as Record<string, unknown>;
      const text = str(part.text).slice(0, 600);
      return (part.lang === "en" || part.lang === "pt") && text ? [{ lang: part.lang, text }] : [];
    });
  if (!say.length) throw new ClaudeUpstreamError("Lesson turn was empty");
  const e = (r.expect ?? null) as Record<string, unknown> | null;
  const c = (r.correction ?? null) as Record<string, unknown> | null;
  const better = str(c?.better);
  const betterEn = str(c?.better_en);
  const done = r.done === true;
  return {
    phase: PHASES.includes(r.phase as Phase) ? (r.phase as Phase) : null,
    say,
    expect: str(e?.pt) ? { pt: str(e?.pt), en: str(e?.en) } : null,
    correction: said && better && betterEn && bare(better) !== bare(said) ? { better, betterEn, why: str(c?.why) } : null,
    done,
    missed: done && Array.isArray(r.missed) ? matchPhrases(r.missed, [...lesson.phrases.map(([pt]) => pt), ...review]) : [],
  };
}

export function lessonMessages(turns: Turn[], trimmed: boolean): ClaudeArgs["messages"] {
  const opening = trimmed
    ? "(The lesson is under way. Its earlier turns are left out to save space; carry on from the turns below.)"
    : "(They have just opened the lesson and are listening. Begin.)";
  return [{ role: "user", content: opening }, ...turns];
}

/** What the browser sent when a lesson ended, checked. Missed phrases must be from the lesson or its review. */
export function finishInput(n: unknown, missed: unknown, review: string[]): { lesson: CourseLesson; missed: string[] } | null {
  const lesson = typeof n === "number" ? courseLesson(n) : null;
  if (!lesson || !Array.isArray(missed)) return null;
  return { lesson, missed: matchPhrases(missed.slice(0, 40), [...lesson.phrases.map(([pt]) => pt), ...review]) };
}

/** The lesson's phrases as one letter of cards, without any she already has. Null when there is nothing new. */
export function courseSet(lesson: CourseLesson, existing: string[]): MaterialSet | null {
  const have = new Set(existing.map(bare));
  const items = lesson.phrases
    .filter(([pt]) => !have.has(bare(pt)))
    .map(([pt, en]) => ({ kind: kindOf(pt), text: pt, meaning: en, newName: lesson.title }));
  return items.length ? { key: `course:${lesson.n}`, title: lesson.title, items } : null;
}

/** Her finished Portuguese lessons. Throws rather than pretend she has done none. */
export async function readProgress(db: SupabaseClient<Database>, student: string): Promise<Progress[]> {
  const { data, error } = await db.from("course_progress").select("lesson, finished_at, missed").eq("student_id", student).eq("language", "pt");
  if (error) throw new Error(`course progress read failed: ${error.message}`);
  return data ?? [];
}
