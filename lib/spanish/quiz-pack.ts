// What the quiz needs to know about Spanish.
import type { QuizPack } from "../quiz";
import { conjugatePresent, isInfinitive, isKnownConjugation } from "./conjugate";
import { COUNTRIES, pluralNationality } from "./countries";

export const SPANISH: QuizPack = {
  lang: "es",
  article: /^(el|la|los|las|un|una|unos|unas)\s+/,
  subject: /^(yo|tú|él|ella|usted|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes)\s+/,
  presentVerbs: ["ser", "estar", "tener", "ir", "hacer", "poder", "querer", "hablar", "comer", "vivir"],
  conjugate: conjugatePresent,
  isInfinitive,
  isKnown: isKnownConjugation,
  // Vosotros is asked only of someone learning the Spanish of Spain.
  persons: (accent) => (accent === "es-ES" ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 5]),
  pronouns: [["yo"], ["tú"], ["él", "ella", "usted"], ["nosotros"], ["vosotros"], ["ellos", "ellas", "ustedes"]],
  countries: COUNTRIES,
  plural: pluralNationality,
  women: ["Ana", "Sofía", "Lucía", "María", "Elena", "Carmen"],
  men: ["Luis", "Carlos", "Diego", "Mateo", "Pablo", "Javier"],
  sentence: {
    one: (name, c) => `${name} es de ${c.country}. ${name} es ___.`,
    two: (a, b, c) => `${a} y ${b} son de ${c.country}. Son ___.`,
    reverse: (woman, nat, c) => ({ prompt: `${woman ? "Ella" : "Él"} es ${nat}. Es de ___.`, answer: c.country }),
  },
};
