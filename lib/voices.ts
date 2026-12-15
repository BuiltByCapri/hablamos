// Choosing among the voices a browser offers, and cutting text into pieces it
// can say.

const GOOD_VOICE = /(paulina|m[oó]nica|jorge|juan|marisol|google espa[nñ]ol|luciana|fernanda|felipe|francisca|google portugu[eê]s|samantha|\bava\b|allison|google us english)/i;
// Apple ships these in every language, and the old robotic ones in English.
// They are jokes, not voices to learn from.
const NOVELTY =
  /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|albert|junior|ralph|kathy|bahh|bells|boing|bubbles|cellos|trinoids|whisper|wobble|zarvox|bad news|good news|jester|organ|superstar)\b/i;

type VoiceLike = { name: string; lang: string };
const tag = (v: VoiceLike) => v.lang.replace("_", "-").toLowerCase();

/** The voices worth offering: any Spanish for Spanish, only Brazilian for Brazilian Portuguese. */
export function voicesFor<V extends VoiceLike>(all: V[], accent: string): V[] {
  return all.filter((v) => (accent === "pt-BR" ? tag(v) === "pt-br" : tag(v).startsWith(accent.slice(0, 2).toLowerCase())));
}

export function rankVoice(v: VoiceLike, accent: string): number {
  let s = 0;
  if (/premium/i.test(v.name)) s += 100;
  if (/enhanced|mejorad|aprimorad/i.test(v.name)) s += 90;
  if (/natural|neural/i.test(v.name)) s += 80;
  if (GOOD_VOICE.test(v.name)) s += 60;
  if (/compact/i.test(v.name)) s -= 40;
  if (NOVELTY.test(v.name)) s -= 80;
  if (tag(v) === accent.toLowerCase()) s += 25;
  else if (accent === "es-MX" && /es-(us|419)/.test(tag(v))) s += 15;
  return s;
}

/** Text as sentences, without the emoji and quotation marks a voice would read out. */
export function sentences(text: string): string[] {
  const plain = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/[«»"“”]/g, "");
  const parts = plain.match(/(?:[^.!?…]|[.](?=\d))+[.!?…]*/g) ?? [];
  return parts.map((p) => p.trim()).filter((p) => /[\p{L}\p{N}]/u.test(p));
}
