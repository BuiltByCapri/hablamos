// The present tense in Brazilian Portuguese, as it is spoken in São Paulo:
// você for "you", a gente for "we" as often as nós, vocês for "you all". Tu is
// left out. So there are four forms, not six, and a gente takes the same one
// as você. Irregular verbs come from the table; the rest follow the regular
// -ar, -er and -ir pattern, with the spelling changes that keep the sound.
import type { Conjugation } from "../spanish/conjugate";

/** eu, você/ele/ela/a gente, nós, vocês/eles/elas. */
export const IRREGULAR_VERBS: Record<string, string[]> = {
  ser: ["sou", "é", "somos", "são"],
  estar: ["estou", "está", "estamos", "estão"],
  ir: ["vou", "vai", "vamos", "vão"],
  ter: ["tenho", "tem", "temos", "têm"],
  vir: ["venho", "vem", "vimos", "vêm"],
  fazer: ["faço", "faz", "fazemos", "fazem"],
  poder: ["posso", "pode", "podemos", "podem"],
  querer: ["quero", "quer", "queremos", "querem"],
  dizer: ["digo", "diz", "dizemos", "dizem"],
  dar: ["dou", "dá", "damos", "dão"],
  ver: ["vejo", "vê", "vemos", "veem"],
  ler: ["leio", "lê", "lemos", "leem"],
  crer: ["creio", "crê", "cremos", "creem"],
  saber: ["sei", "sabe", "sabemos", "sabem"],
  trazer: ["trago", "traz", "trazemos", "trazem"],
  pôr: ["ponho", "põe", "pomos", "põem"],
  haver: ["hei", "há", "havemos", "hão"],
  pedir: ["peço", "pede", "pedimos", "pedem"],
  medir: ["meço", "mede", "medimos", "medem"],
  ouvir: ["ouço", "ouve", "ouvimos", "ouvem"],
  perder: ["perco", "perde", "perdemos", "perdem"],
  valer: ["valho", "vale", "valemos", "valem"],
  dormir: ["durmo", "dorme", "dormimos", "dormem"],
  cobrir: ["cubro", "cobre", "cobrimos", "cobrem"],
  descobrir: ["descubro", "descobre", "descobrimos", "descobrem"],
  subir: ["subo", "sobe", "subimos", "sobem"],
  fugir: ["fujo", "foge", "fugimos", "fogem"],
  sentir: ["sinto", "sente", "sentimos", "sentem"],
  mentir: ["minto", "mente", "mentimos", "mentem"],
  servir: ["sirvo", "serve", "servimos", "servem"],
  vestir: ["visto", "veste", "vestimos", "vestem"],
  preferir: ["prefiro", "prefere", "preferimos", "preferem"],
  sugerir: ["sugiro", "sugere", "sugerimos", "sugerem"],
  repetir: ["repito", "repete", "repetimos", "repetem"],
  seguir: ["sigo", "segue", "seguimos", "seguem"],
  conseguir: ["consigo", "consegue", "conseguimos", "conseguem"],
  divertir: ["divirto", "diverte", "divertimos", "divertem"],
  sair: ["saio", "sai", "saímos", "saem"],
  cair: ["caio", "cai", "caímos", "caem"],
  rir: ["rio", "ri", "rimos", "riem"],
  sorrir: ["sorrio", "sorri", "sorrimos", "sorriem"],
  construir: ["construo", "constrói", "construímos", "constroem"],
  odiar: ["odeio", "odeia", "odiamos", "odeiam"],
};

/** Common ways people type a verb without its accent. */
const ACCENT_FIXES: Record<string, string> = { por: "pôr" };

export const CONJUGATION_PRONOUNS = ["eu", "você / ele / ela / a gente", "nós", "vocês / eles / elas"] as const;

const REFLEXIVE = ["me", "se", "nos", "se"];

function conjugateRegular(verb: string): string[] | null {
  const ending = verb.slice(-2);
  const stem = verb.slice(0, -2);
  if (!stem) return null;
  // passear: passeio, but passeamos.
  if (ending === "ar" && stem.endsWith("e")) return [`${stem}io`, `${stem}ia`, `${stem}amos`, `${stem}iam`];
  if (ending === "ar") return [`${stem}o`, `${stem}a`, `${stem}amos`, `${stem}am`];
  // incluir: inclui, incluímos. A verb in -guir or -quir is not one of these.
  if (ending === "ir" && stem.endsWith("u") && !/[gq]u$/.test(stem)) return [`${stem}o`, `${stem}i`, `${stem}ímos`, `${stem}em`];
  if (ending !== "er" && ending !== "ir") return null;
  // The spelling that keeps the sound before -o: conheço, dirijo.
  const first = stem.endsWith("c") ? `${stem.slice(0, -1)}ç` : stem.endsWith("g") ? `${stem.slice(0, -1)}j` : stem.replace(/gu$/, "g");
  return [`${first}o`, `${stem}e`, ending === "er" ? `${stem}emos` : `${stem}imos`, `${stem}em`];
}

/**
 * The four present-tense forms of an infinitive, or null when the input is not
 * one. A reflexive verb may be written chamar-se or se chamar; its forms put
 * the pronoun first, as Brazilians say it: eu me chamo.
 */
export function conjugatePresent(input: string): Conjugation | null {
  let verb = input.trim().toLowerCase().normalize("NFC");
  const reflexive = verb.match(/^(?:se\s+(.+)|(.+)-se)$/);
  if (reflexive) {
    const base = conjugatePresent(reflexive[1] ?? reflexive[2]);
    if (!base || base.reflexive) return null;
    return { verb: `${base.verb}-se`, forms: base.forms.map((f, i) => `${REFLEXIVE[i]} ${f}`), irregular: base.irregular, reflexive: true };
  }
  if (!/^[a-záâãàéêíóôõúç]+$/.test(verb)) return null;
  verb = ACCENT_FIXES[verb] ?? verb;
  if (Object.hasOwn(IRREGULAR_VERBS, verb)) return { verb, forms: [...IRREGULAR_VERBS[verb]], irregular: true, reflexive: false };
  const regular = conjugateRegular(verb);
  return regular && { verb, forms: regular, irregular: false, reflexive: false };
}

const baseOf = (verb: string) => verb.replace(/-se$/, "");

/** As in Spanish: a regular-looking word is a verb only when its meaning reads "to ...". */
export function isInfinitive(text: string, meaning: string): boolean {
  const c = conjugatePresent(text);
  return !!c && /^\s*to\s+\S/i.test(meaning);
}

/** "-ar", "-er" or "-ir": the family a verb conjugates in. */
export const verbFamily = (verb: string): string => `-${baseOf(verb).slice(-2)}`;

/** Common verbs the regular pattern gets right. Only these and the table are trusted for a quiz. */
export const KNOWN_REGULAR = new Set([
  // -ar
  "falar", "morar", "trabalhar", "estudar", "precisar", "gostar", "comprar", "cozinhar", "andar", "escutar", "olhar", "chegar",
  "tomar", "viajar", "dançar", "cantar", "ajudar", "chamar", "levar", "preparar", "limpar", "jantar", "almoçar", "nadar",
  "terminar", "usar", "visitar", "esperar", "procurar", "pagar", "ensinar", "ganhar", "lavar", "voltar", "descansar",
  "praticar", "tocar", "trocar", "mudar", "começar", "acabar", "achar", "pensar", "lembrar", "encontrar", "ficar", "pegar",
  "deixar", "ligar", "mandar", "acordar", "levantar", "sentar", "fechar", "entrar", "parar", "perguntar", "conversar",
  "experimentar", "reservar", "beijar", "namorar", "brincar", "tirar", "passar", "amar", "passear",
  // -er
  "comer", "beber", "aprender", "entender", "correr", "vender", "dever", "responder", "conhecer", "escrever", "viver",
  "receber", "parecer", "esquecer", "descer", "acontecer", "escolher", "resolver", "mexer", "atender",
  // -ir
  "abrir", "decidir", "assistir", "partir", "permitir", "existir", "dividir", "discutir", "dirigir", "desistir", "insistir",
  "incluir",
]);

export function isKnownConjugation(input: string): boolean {
  const c = conjugatePresent(input);
  if (!c) return false;
  const base = baseOf(c.verb);
  return Object.hasOwn(IRREGULAR_VERBS, base) || KNOWN_REGULAR.has(base);
}
