import { NextResponse, type NextRequest } from "next/server";
import { callClaude, ClaudeCapError, ClaudeUpstreamError } from "../../../lib/claude";
import {
  buildLessonPrompt,
  cleanLessonReply,
  LESSON_TOOL,
  LessonInputError,
  lessonMessages,
  readProgress,
  reviewFor,
  validateLessonInput,
} from "../../../lib/course";
import { getServerClient } from "../../../lib/supabase/server";

export const maxDuration = 60;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/** POST JSON `{ lesson, turns }`. Answers with the tutor's next turn in that lesson. Always acts as the signed-in student. */
export async function POST(request: NextRequest) {
  try {
    const db = getServerClient();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return fail(401, "not_signed_in");
    const me = auth.user.id;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, "bad_json");
    }
    const { lesson, turns, trimmed } = validateLessonInput(body);

    const [profileRes, progress] = await Promise.all([
      db.from("profiles").select("display_name").eq("id", me).single(),
      readProgress(db, me),
    ]);
    if (profileRes.error) throw new Error(`lesson read failed: ${profileRes.error.message}`);
    const review = reviewFor(progress, lesson.n);

    const raw = await callClaude<unknown>({
      userId: me,
      system: buildLessonPrompt({ lesson, review, name: profileRes.data?.display_name?.trim() || null }),
      messages: lessonMessages(turns, trimmed),
      tool: LESSON_TOOL,
      maxTokens: 1000,
      timeoutMs: 45_000,
    });
    return NextResponse.json(cleanLessonReply(raw, lesson, review, turns.at(-1)?.content ?? null));
  } catch (err) {
    if (err instanceof LessonInputError) return fail(400, "bad_input");
    if (err instanceof ClaudeCapError) return fail(429, "daily_limit");
    if (err instanceof ClaudeUpstreamError) {
      console.error("learn upstream", err.status, err.message);
      return fail(502, "upstream");
    }
    console.error("learn failed", err);
    return fail(500, "learn_failed");
  }
}
