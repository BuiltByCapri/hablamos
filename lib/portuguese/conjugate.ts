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

/**
 * Verbs that break the pattern in a way others share. `rest` is the verb
 * without the ending its family is named for.
 */
const FAMILIES: { verbs: string; end: string; forms: (rest: string) => string[] }[] = [
  { verbs: "manter obter conter deter reter entreter abster suster ater", end: "ter", forms: (r) => [`${r}tenho`, `${r}tém`, `${r}temos`, `${r}têm`] },
  { verbs: "intervir convir provir sobrevir advir", end: "vir", forms: (r) => [`${r}venho`, `${r}vém`, `${r}vimos`, `${r}vêm`] },
  { verbs: "prever rever antever", end: "ver", forms: (r) => [`${r}vejo`, `${r}vê`, `${r}vemos`, `${r}veem`] },
  { verbs: "supor propor compor dispor expor impor opor depor repor transpor pressupor indispor sobrepor contrapor decompor recompor justapor", end: "por", forms: (r) => [`${r}ponho`, `${r}põe`, `${r}pomos`, `${r}põem`] },
  { verbs: "satisfazer desfazer refazer", end: "fazer", forms: (r) => [`${r}faço`, `${r}faz`, `${r}fazemos`, `${r}fazem`] },
  { verbs: "contradizer desdizer maldizer predizer", end: "dizer", forms: (r) => [`${r}digo`, `${r}diz`, `${r}dizemos`, `${r}dizem`] },
  { verbs: "reler", end: "ler", forms: (r) => [`${r}leio`, `${r}lê`, `${r}lemos`, `${r}leem`] },
  { verbs: "descrer", end: "crer", forms: (r) => [`${r}creio`, `${r}crê`, `${r}cremos`, `${r}creem`] },
  { verbs: "equivaler", end: "valer", forms: (r) => [`${r}valho`, `${r}vale`, `${r}valemos`, `${r}valem`] },
  { verbs: "requerer", end: "querer", forms: (r) => [`${r}queiro`, `${r}quer`, `${r}queremos`, `${r}querem`] },
  { verbs: "caber", end: "caber", forms: () => ["caibo", "cabe", "cabemos", "cabem"] },
  { verbs: "doer roer moer corroer remoer", end: "oer", forms: (r) => [`${r}oo`, `${r}ói`, `${r}oemos`, `${r}oem`] },
  { verbs: "destruir reconstruir", end: "uir", forms: (r) => [`${r}uo`, `${r}ói`, `${r}uímos`, `${r}oem`] },
  { verbs: "despedir impedir expedir desimpedir", end: "edir", forms: (r) => [`${r}eço`, `${r}ede`, `${r}edimos`, `${r}edem`] },
  { verbs: "traduzir produzir conduzir reduzir seduzir introduzir deduzir induzir reproduzir luzir", end: "uzir", forms: (r) => [`${r}uzo`, `${r}uz`, `${r}uzimos`, `${r}uzem`] },
  // i in every form but nós.
  { verbs: "prevenir", end: "enir", forms: (r) => [`${r}ino`, `${r}ine`, `${r}enimos`, `${r}inem`] },
  { verbs: "agredir progredir regredir transgredir", end: "edir", forms: (r) => [`${r}ido`, `${r}ide`, `${r}edimos`, `${r}idem`] },
  { verbs: "polir", end: "olir", forms: (r) => [`${r}ulo`, `${r}ule`, `${r}olimos`, `${r}ulem`] },
  // u for eu and nós, o for the rest, like subir.
  { verbs: "sumir consumir", end: "umir", forms: (r) => [`${r}umo`, `${r}ome`, `${r}umimos`, `${r}omem`] },
  { verbs: "sacudir acudir", end: "udir", forms: (r) => [`${r}udo`, `${r}ode`, `${r}udimos`, `${r}odem`] },
  { verbs: "cuspir", end: "uspir", forms: (r) => [`${r}uspo`, `${r}ospe`, `${r}uspimos`, `${r}ospem`] },
  { verbs: "entupir", end: "upir", forms: (r) => [`${r}upo`, `${r}ope`, `${r}upimos`, `${r}opem`] },
  // The stress lands on a vowel that needs its accent.
  { verbs: "reunir", end: "unir", forms: (r) => [`${r}úno`, `${r}úne`, `${r}unimos`, `${r}únem`] },
  { verbs: "proibir coibir", end: "ibir", forms: (r) => [`${r}íbo`, `${r}íbe`, `${r}ibimos`, `${r}íbem`] },
  { verbs: "saudar", end: "udar", forms: (r) => [`${r}údo`, `${r}úda`, `${r}udamos`, `${r}údam`] },
  { verbs: "arruinar", end: "inar", forms: (r) => [`${r}íno`, `${r}ína`, `${r}inamos`, `${r}ínam`] },
  { verbs: "mobiliar", end: "iliar", forms: (r) => [`${r}ílio`, `${r}ília`, `${r}iliamos`, `${r}íliam`] },
  { verbs: "incendiar ansiar mediar intermediar remediar", end: "iar", forms: (r) => [`${r}eio`, `${r}eia`, `${r}iamos`, `${r}eiam`] },
];
const FAMILY_FORMS = new Map(
  FAMILIES.flatMap(({ verbs, end, forms }) => verbs.split(" ").map((v): [string, string[]] => [v, forms(v.slice(0, v.length - end.length))])),
);
const irregularForms = (verb: string): string[] | undefined =>
  Object.hasOwn(IRREGULAR_VERBS, verb) ? IRREGULAR_VERBS[verb] : FAMILY_FORMS.get(verb);

/** -ir verbs whose e or o stays put for eu, unlike the rest. */
const KEEPS_VOWEL = /(erg|explod|implod)ir$/;

/** Common ways people type a verb without its accent. */
const ACCENT_FIXES: Record<string, string> = { por: "pôr" };

export const CONJUGATION_PRONOUNS = ["eu", "você / ele / ela / a gente", "nós", "vocês / eles / elas"] as const;

const REFLEXIVE = ["me", "se", "nos", "se"];

function conjugateByPattern(verb: string): { forms: string[]; irregular: boolean } | null {
  const ending = verb.slice(-2);
  const stem = verb.slice(0, -2);
  if (!stem) return null;
  const regular = (forms: string[]) => ({ forms, irregular: false });
  // passear: passeio, but passeamos.
  if (ending === "ar" && stem.endsWith("e")) return regular([`${stem}io`, `${stem}ia`, `${stem}amos`, `${stem}iam`]);
  if (ending === "ar") return regular([`${stem}o`, `${stem}a`, `${stem}amos`, `${stem}am`]);
  // incluir: inclui, incluímos. A verb in -guir or -quir is not one of these.
  if (ending === "ir" && stem.endsWith("u") && !/[gq]u$/.test(stem)) return regular([`${stem}o`, `${stem}i`, `${stem}ímos`, `${stem}em`]);
  // atrair, distrair, recair: like sair.
  if (ending === "ir" && stem.endsWith("a")) return { forms: [`${stem}io`, `${stem}i`, `${stem}ímos`, `${stem}em`], irregular: true };
  if (ending !== "er" && ending !== "ir") return null;
  // The spelling that keeps the sound before -o: conheço, dirijo.
  const first = stem.endsWith("c") ? `${stem.slice(0, -1)}ç` : stem.endsWith("g") ? `${stem.slice(0, -1)}j` : stem.replace(/gu$/, "g");
  const rest = [`${stem}e`, ending === "er" ? `${stem}emos` : `${stem}imos`, `${stem}em`];
  // In -ir verbs a last e turns to i for eu, and an o to u: prefiro, durmo.
  const vowel = first.match(/^(.*)([eo])([^aeiou]+)$/);
  if (ending === "ir" && vowel && !KEEPS_VOWEL.test(verb))
    return { forms: [`${vowel[1]}${vowel[2] === "e" ? "i" : "u"}${vowel[3]}o`, ...rest], irregular: true };
  return regular([`${first}o`, ...rest]);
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
  const known = irregularForms(verb);
  if (known) return { verb, forms: [...known], irregular: true, reflexive: false };
  const built = conjugateByPattern(verb);
  return built && { verb, ...built, reflexive: false };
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
  return !!irregularForms(base) || KNOWN_REGULAR.has(base);
}
