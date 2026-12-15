// A tutor's turn in a lesson, as the browser and the server both handle it.
// Kept apart from lib/course.ts so the lesson screen can use it without
// pulling server code into the page.
import type { Correction } from "./talk";

export const PHASES = ["review", "teach", "note", "practice", "check", "wrap"] as const;
export type Phase = (typeof PHASES)[number];
export type Part = { lang: "en" | "pt"; text: string };
export type LessonReply = {
  phase: Phase | null;
  say: Part[];
  /** What she should say now, when there is one thing. */
  expect: { pt: string; en: string } | null;
  correction: Correction | null;
  done: boolean;
  missed: string[];
};

/**
 * A tutor's turn as text for the history sent back with the next one. It keeps
 * the phase, which language each part was in and what she was asked to say,
 * so the tutor can tell where in the lesson it is.
 */
export function lessonTurnText(reply: Pick<LessonReply, "say"> & Partial<Pick<LessonReply, "phase" | "expect">>): string {
  const parts = reply.say.map((p) => `[${p.lang}] ${p.text}`).join(" ");
  return `${reply.phase ? `[${reply.phase}] ` : ""}${parts}${reply.expect ? ` (expecting: ${reply.expect.pt})` : ""}`;
}
