// What the quiz needs to know about Brazilian Portuguese.
import type { QuizPack } from "../quiz";
import { conjugatePresent, isInfinitive, isKnownConjugation } from "./conjugate";
import { COUNTRIES, fromCountry, pluralNationality, type PtCountry } from "./countries";

// "Estou com fome" and "eu estou com fome" are the same answer, since the verb
// already says who. Only where it does: "eu está" keeps its eu and stays wrong.
const EU = /^eu (?=(?:(?:não|já|me|te|também) )*\S*(?:o|ou|ei|(?<![ao])i|ia|ava)(?: |$))/;
const NOS = /^nós (?=(?:(?:não|já|nos|te|também) )*\S*mos(?: |$))/;

const from = (c: unknown) => fromCountry(c as PtCountry);

export const PORTUGUESE: QuizPack = {
  lang: "pt",
  article: /^(o|a|os|as|um|uma|uns|umas)\s+/,
  subject: /^(eu|você|ele|ela|a gente|nós|vocês|eles|elas)\s+/,
  presentVerbs: ["ser", "estar", "ter", "ir", "fazer", "poder", "querer", "falar", "comer", "abrir"],
  loosen: (s) => s.replace(EU, "").replace(NOS, "").replace(/\b(segunda|terça|quarta|quinta|sexta)[- ]feira\b/g, "$1"),
  conjugate: conjugatePresent,
  isInfinitive,
  isKnown: isKnownConjugation,
  persons: () => [0, 1, 2, 3],
  // A gente is asked like any other pronoun, since it means we and takes você's form.
  pronouns: [["eu"], ["você", "ele", "ela", "a gente"], ["nós"], ["vocês", "eles", "elas"]],
  countries: COUNTRIES,
  plural: pluralNationality,
  women: ["Ana", "Beatriz", "Camila", "Juliana", "Larissa", "Fernanda"],
  men: ["João", "Lucas", "Rafael", "Thiago", "Pedro", "Bruno"],
  sentence: {
    one: (name, c) => `${name} é ${from(c)}. ${name} é ___.`,
    two: (a, b, c) => `${a} e ${b} são ${from(c)}. São ___.`,
    // The blank takes the preposition too, because do, da and dos are the hard part.
    reverse: (woman, nat, c) => ({ prompt: `${woman ? "Ela" : "Ele"} é ${nat}. ${woman ? "Ela" : "Ele"} é ___. (de + ${c.country})`, answer: from(c) }),
  },
};
