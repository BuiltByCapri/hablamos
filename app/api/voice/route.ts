import { NextResponse, type NextRequest } from "next/server";
import { parseVoiceRequest, synthesize, VoiceInputError } from "../../../lib/cloud-voice";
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
    const audio = await synthesize(parseVoiceRequest(body));
    if (!audio) return fail(404, "no_cloud_voice");
    return new NextResponse(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" } });
  } catch (err) {
    if (err instanceof VoiceInputError) return fail(400, "bad_input");
    console.error("voice failed", err);
    return fail(502, "voice_failed");
  }
}
