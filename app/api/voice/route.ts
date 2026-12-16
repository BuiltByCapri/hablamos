import { NextResponse, type NextRequest } from "next/server";
import { chargeVoice, cloudVoiceConfigured, parseVoiceRequest, synthesize, VoiceCapError, VoiceInputError } from "../../../lib/cloud-voice";
import { getAdminClient } from "../../../lib/supabase/admin";
import { getServerClient } from "../../../lib/supabase/server";

export const maxDuration = 30;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/**
 * POST JSON `{ text, lang, rate }`. Answers with MP3 of one sentence in a natural
 * voice. 404 means no cloud voice is set up, and the browser should use its own.
 */
export async function POST(request: NextRequest) {
  try {
    const db = getServerClient();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return fail(401, "not_signed_in");

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, "bad_json");
    }
    const req = parseVoiceRequest(body);
    if (!cloudVoiceConfigured()) return fail(404, "no_cloud_voice");
    await chargeVoice(auth.user.id, req.text.length, {
      add: async (user, day, chars) => {
        const { data, error } = await getAdminClient().rpc("add_voice_chars", { p_user: user, p_day: day, p_chars: chars });
        if (error) throw new Error(`voice usage failed: ${error.message}`);
        return data;
      },
    });
    const audio = await synthesize(req);
    if (!audio) return fail(404, "no_cloud_voice");
    return new NextResponse(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" } });
  } catch (err) {
    if (err instanceof VoiceInputError) return fail(400, "bad_input");
    if (err instanceof VoiceCapError) return fail(429, "daily_limit");
    console.error("voice failed", err);
    return fail(502, "voice_failed");
  }
}
