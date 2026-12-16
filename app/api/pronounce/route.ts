import { NextResponse, type NextRequest } from "next/server";
import { cloudVoiceConfigured } from "../../../lib/cloud-voice";
import { assessPronunciation, MAX_PRONOUNCE_BYTES, parsePronounceQuery, PronounceInputError } from "../../../lib/pronounce";
import { getAdminClient } from "../../../lib/supabase/admin";
import { getServerClient } from "../../../lib/supabase/server";

export const maxDuration = 30;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

function dailyChecks(): number {
  const n = Number(process.env.PRON_DAILY_CHECKS);
  return Number.isFinite(n) && n > 0 ? n : 150;
}

/**
 * POST a WAV recording, with `?text=` the phrase she was asked to say. Answers
 * with her score and each word's. 404 means no Speech key is set up.
 */
export async function POST(request: NextRequest) {
  try {
    const db = getServerClient();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return fail(401, "not_signed_in");

    const { text } = parsePronounceQuery(request.nextUrl.searchParams);
    const audio = await request.arrayBuffer();
    const head = new Uint8Array(audio, 0, Math.min(4, audio.byteLength));
    if (audio.byteLength < 1000 || audio.byteLength > MAX_PRONOUNCE_BYTES || String.fromCharCode(...head) !== "RIFF")
      return fail(400, "bad_audio");
    if (!cloudVoiceConfigured()) return fail(404, "no_checker");

    const { data: used, error } = await getAdminClient().rpc("add_pron_check", {
      p_user: auth.user.id,
      p_day: new Date().toISOString().slice(0, 10),
    });
    if (error) throw new Error(`check usage failed: ${error.message}`);
    if (used > dailyChecks()) return fail(429, "daily_limit");

    const result = await assessPronunciation({ audio, text });
    if (!result) return NextResponse.json({ heard: false });
    return NextResponse.json({ heard: true, ...result });
  } catch (err) {
    if (err instanceof PronounceInputError) return fail(400, "bad_input");
    console.error("pronounce failed", err);
    return fail(502, "pronounce_failed");
  }
}
