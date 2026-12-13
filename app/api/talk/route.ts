import { NextResponse, type NextRequest } from "next/server";
import { callClaude, ClaudeCapError, ClaudeUpstreamError } from "../../../lib/claude";
import { speechFor } from "../../../lib/language";
import { itemStats, toRevisit } from "../../../lib/progress";
import { getServerClient } from "../../../lib/supabase/server";
import { buildTalkPrompt, cleanReply, focusFor, REPLY_TOOL, talkMessages, TalkInputError, validateTalkInput, wordsForCall } from "../../../lib/talk";

export const maxDuration = 60;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/** POST JSON `{ lang, scene, level, lesson?, turns }`. Answers with the tutor's next line. Always acts as the signed-in student. */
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
    const input = validateTalkInput(body);

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("accent, voice, display_name, focus, focus_updated_by")
      .eq("id", me)
      .single();
    if (profileError) throw new Error(`profile read failed: ${profileError.message}`);
    // What the call screen was in, so a switch in another tab can't change it mid-call.
    const lang = input.lang;

    const [itemsRes, resultsRes, linksRes] = await Promise.all([
      db
        .from("items")
        .select("id, kind, text, meaning, created_at")
        .eq("student_id", me)
        .eq("language", lang)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      db
        .from("session_results")
        .select("item_id, outcome, at, sessions!inner(student_id)")
        .eq("sessions.student_id", me)
        .order("at", { ascending: false }),
      db.from("tutor_links").select("tutor_id, language").eq("student_id", me),
    ]);
    for (const r of [itemsRes, resultsRes, linksRes]) if (r.error) throw new Error(`words read failed: ${r.error.message}`);
    const revisit = toRevisit(
      itemStats((resultsRes.data ?? []).map((r) => ({ itemId: r.item_id, outcome: r.outcome, at: r.at }))),
      new Date(),
    );

    const raw = await callClaude<unknown>({
      userId: me,
      system: buildTalkPrompt(
        {
          lang,
          accent: speechFor(lang, profile).accent,
          name: profile.display_name?.trim() || null,
          focus: focusFor(lang, profile, me, linksRes.data ?? []),
          words: wordsForCall(itemsRes.data ?? [], revisit),
        },
        input,
      ),
      messages: talkMessages(input.turns),
      tool: REPLY_TOOL,
      maxTokens: 800,
      timeoutMs: 45_000,
    });
    return NextResponse.json(cleanReply(raw, input.turns.at(-1)?.content ?? null));
  } catch (err) {
    if (err instanceof TalkInputError) return fail(400, "bad_input");
    if (err instanceof ClaudeCapError) return fail(429, "daily_limit");
    if (err instanceof ClaudeUpstreamError) {
      console.error("talk upstream", err.status, err.message);
      return fail(502, "upstream");
    }
    console.error("talk failed", err);
    return fail(500, "talk_failed");
  }
}
