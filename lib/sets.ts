// Sets the app adds to a student's own material: starter sets, the words of a
// listening lesson, corrections kept from a call. The write is the add_sets
// function in 0013_languages.sql, as the signed-in student.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Lang } from "./language";
import { kindOf, type MaterialSet } from "./portuguese/sets";
import type { Correction } from "./talk";

export async function addSetsWith(ctx: { db: SupabaseClient }, language: Lang, sets: MaterialSet[]): Promise<number> {
  const { data, error } = await ctx.db.rpc("add_sets", { p_language: language, p_sets: sets });
  if (error) throw new Error(`add sets failed: ${error.message}`);
  return data as number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const CALL_TOPIC = "From your calls";

/** The corrections she kept, as one letter. Null when what the browser sent can't be used. */
export function callSet(callId: string, sceneLabel: string, kept: Pick<Correction, "better" | "betterEn">[]): MaterialSet | null {
  if (!UUID.test(callId) || !Array.isArray(kept)) return null;
  const items = kept.slice(0, 40).flatMap((k) => {
    const text = String(k?.better ?? "").trim().slice(0, 300);
    const meaning = String(k?.betterEn ?? "").trim().slice(0, 300);
    return text && meaning ? [{ kind: kindOf(text), text, meaning, newName: CALL_TOPIC }] : [];
  });
  return items.length ? { key: `call:${callId}`, title: `From your call: ${sceneLabel}`, items } : null;
}
