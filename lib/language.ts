// The languages the app teaches, and the few facts every screen needs about
// each: its name, how a letter greets her, which voice reads it, and the
// accented letters her keyboard may not have.

export type Lang = "es" | "pt";

export type LanguageFacts = {
  /** As written in labels: "Write it in Portuguese". */
  name: string;
  /** As written where the variety matters. */
  fullName: string;
  hello: string;
  letters: string[];
};

export const LANGUAGES: Record<Lang, LanguageFacts> = {
  es: { name: "Spanish", fullName: "Spanish", hello: "Hola", letters: ["á", "é", "í", "ó", "ú", "ñ", "ü"] },
  pt: {
    name: "Portuguese",
    fullName: "Brazilian Portuguese",
    hello: "Olá",
    letters: ["á", "é", "í", "ó", "ú", "â", "ê", "ô", "ã", "õ", "à", "ç"],
  },
};

export const LANGS = Object.keys(LANGUAGES) as Lang[];

export const isLang = (v: unknown): v is Lang => v === "es" || v === "pt";

/** A stored language code, falling back to Spanish for anything unknown. */
export const asLang = (v: string | null | undefined): Lang => (isLang(v) ? v : "es");

/**
 * How the browser should speak this student's language. The accent and voice on
 * the profile were chosen for Spanish; Portuguese is always Brazilian, with the
 * best voice the device has.
 */
export function speechFor(lang: Lang, profile: { accent: string; voice: string | null }): { accent: string; voice: string | null } {
  return lang === "es" ? { accent: profile.accent, voice: profile.voice } : { accent: "pt-BR", voice: null };
}

/** The language of a speech locale: "pt-BR" is "pt". */
export const langOfAccent = (accent: string): Lang => asLang(accent.slice(0, 2).toLowerCase());
