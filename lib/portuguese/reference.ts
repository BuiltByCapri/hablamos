// Reference tables for Brazilian Portuguese, shaped like the Spanish ones and
// written for someone who already has some Spanish.

export const PRONOUNS: [string, string][] = [
  ["eu", "I"],
  ["você", "you"],
  ["ele / ela", "he / she"],
  ["a gente", "we (everyday)"],
  ["nós", "we"],
  ["vocês", "you all"],
  ["eles / elas", "they"],
];

export const PRONOUN_NOTE =
  "In São Paulo you say você to almost everyone. Use o senhor or a senhora for someone older. A gente means we and is what people say most, but its verb is the same as você's: a gente fala, never a gente falamos.";

/** Person, then falar, comer, abrir. */
export const VERB_ENDINGS: string[][] = [
  ["eu", "falo", "como", "abro"],
  ["você / ele / ela / a gente", "fala", "come", "abre"],
  ["nós", "falamos", "comemos", "abrimos"],
  ["vocês / eles / elas", "falam", "comem", "abrem"],
];

/** Person, then ser, estar. */
export const SER_ESTAR: string[][] = [
  ["eu", "sou", "estou"],
  ["você / ele / ela / a gente", "é", "está"],
  ["nós", "somos", "estamos"],
  ["vocês / eles / elas", "são", "estão"],
];

export const SER_ESTAR_NOTE = {
  ser: 'Ser is for what something is: identity, traits, origin, as in Spanish ("sou a Ana", "sou alta", "sou dos Estados Unidos"). It is also for where a place is, which Spanish gives to estar: "onde é o banheiro?".',
  estar: 'Estar is for how or where someone is right now ("estou cansada", "estou em casa"). Out loud it shrinks: estou is "tô", está is "tá". You will hear "tá bom" all day.',
};

/** Saying what is about to happen, and what is happening: the two most useful patterns after the present. */
export const EVERYDAY_PATTERNS: { label: string; note: string; examples: [string, string][] }[] = [
  {
    label: "Going to: ir plus the verb",
    note: "The everyday future. Spanish puts an a in the middle (voy a comer). Portuguese doesn't.",
    examples: [["Vou comer.", "I'm going to eat."], ["A gente vai sair.", "We're going to go out."], ["Você vai pagar?", "Are you going to pay?"]],
  },
  {
    label: "Right now: estar plus -ndo",
    note: "falar, falando. comer, comendo. abrir, abrindo.",
    examples: [["Estou aprendendo português.", "I'm learning Portuguese."], ["O que você está fazendo?", "What are you doing?"]],
  },
  {
    label: "Saying no: não before the verb",
    note: "One não is enough. People often add a second at the end for weight.",
    examples: [["Não falo muito bem.", "I don't speak very well."], ["Não quero, não.", "No, I don't want to."]],
  },
  {
    label: "To like takes de",
    note: "Gostar works like an English verb, not like gustar: you are the one doing it. It always needs de, which fuses with the article.",
    examples: [["Gosto de café.", "I like coffee."], ["Gostei do restaurante.", "I liked the restaurant."]],
  },
];

/** How it sounds, for someone who reads it through Spanish. `say` is spoken on tap. */
export const SOUNDS: { label: string; note: string; words: [string, string][] }[] = [
  {
    label: "ti and di sound like chee and jee",
    note: "And so do te and de at the end of a word, because a final e sounds like ee.",
    words: [["tia", "aunt"], ["dia", "day"], ["noite", "night"], ["cidade", "city"], ["de tarde", "in the afternoon"]],
  },
  {
    label: "A final o sounds like oo, a final e like ee",
    note: "obrigado ends in doo. leite ends in chee.",
    words: [["obrigado", "thank you (said by a man)"], ["carro", "car"], ["leite", "milk"], ["quente", "hot"]],
  },
  {
    label: "ão, ãe and õe go through the nose",
    note: "Start to say ow, and let it out through your nose without closing your lips. pão is bread. pau is a stick, and slang for something else, so the nose matters.",
    words: [["pão", "bread"], ["não", "no"], ["mãe", "mother"], ["limões", "limes"], ["São Paulo", "São Paulo"]],
  },
  {
    label: "A final m is not an m",
    note: "Your lips never close. It only makes the vowel before it nasal.",
    words: [["bom", "good"], ["sim", "yes"], ["também", "also"], ["um", "one"], ["tem", "there is"]],
  },
  {
    label: "r at the start, and rr, sound like an English h",
    note: "Rio starts like he. Between vowels, a single r is a quick tap, as in Spanish.",
    words: [["Rio", "Rio"], ["rua", "street"], ["carro", "car"], ["caro", "expensive"]],
  },
  {
    label: "lh is the lli in million, nh is Spanish ñ",
    note: "lh is never a y, the way ll is in Latin America: trabalho is tra-BAH-lyoo.",
    words: [["trabalho", "work"], ["filha", "daughter"], ["banheiro", "bathroom"], ["amanhã", "tomorrow"]],
  },
  {
    label: "A final l sounds like oo",
    note: "Brasil is bra-ZEE-oo.",
    words: [["Brasil", "Brazil"], ["legal", "cool"], ["hotel", "hotel"]],
  },
  {
    label: "j, and g before e or i, sound like the s in measure",
    note: "Never the h of Spanish. x is usually sh.",
    words: [["hoje", "today"], ["gente", "people"], ["já", "already"], ["abacaxi", "pineapple"]],
  },
  {
    label: "The hat and the accent change the vowel",
    note: "ó and é are open, like aw and eh. ô and ê are closed, like oh and ay. avó is grandmother and avô is grandfather.",
    words: [["avó", "grandmother"], ["avô", "grandfather"], ["café", "coffee"], ["você", "you"]],
  },
];

/** Letter, English-reader respelling, and the letter's Brazilian name (what is said aloud). */
export const ALPHABET: { l: string; p: string; n: string }[] = [
  { l: "A", p: "ah", n: "á" }, { l: "B", p: "bay", n: "bê" }, { l: "C", p: "say", n: "cê" }, { l: "D", p: "day", n: "dê" },
  { l: "E", p: "eh", n: "é" }, { l: "F", p: "eh-fee", n: "efe" }, { l: "G", p: "zhay", n: "gê" }, { l: "H", p: "ah-gah", n: "agá" },
  { l: "I", p: "ee", n: "i" }, { l: "J", p: "zhaw-tah", n: "jota" }, { l: "K", p: "kah", n: "cá" }, { l: "L", p: "eh-lee", n: "ele" },
  { l: "M", p: "eh-mee", n: "eme" }, { l: "N", p: "eh-nee", n: "ene" }, { l: "O", p: "aw", n: "ó" }, { l: "P", p: "pay", n: "pê" },
  { l: "Q", p: "kay", n: "quê" }, { l: "R", p: "eh-hee", n: "erre" }, { l: "S", p: "eh-see", n: "esse" }, { l: "T", p: "tay", n: "tê" },
  { l: "U", p: "oo", n: "u" }, { l: "V", p: "vay", n: "vê" }, { l: "W", p: "dah-blee-oo", n: "dáblio" }, { l: "X", p: "sheess", n: "xis" },
  { l: "Y", p: "eep-see-lohn", n: "ípsilon" }, { l: "Z", p: "zay", n: "zê" },
];

export const NUMBER_PATTERNS: { label: string; note: string; words: string[] }[] = [
  {
    label: "0 to 15: memorize these",
    note: "One and two change for feminine things: uma água, duas cervejas. On the phone, six is meia, short for half a dozen.",
    words: ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze"],
  },
  { label: "16 to 19: ten and a digit, fused", note: "", words: ["dezesseis", "dezessete", "dezoito", "dezenove"] },
  { label: "The tens", note: "", words: ["vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"] },
  {
    label: 'In between: joined by "e"',
    note: "Always separate words, the twenties included, unlike Spanish.",
    words: ["vinte e um", "trinta e cinco", "noventa e nove"],
  },
  {
    label: "Hundreds",
    note: 'cem on its own, cento when more follows (but cem mil), and "e" between every part. The hundreds change for feminine things: duzentas pessoas.',
    words: ["cem", "cento e dez", "duzentos", "trezentos", "quinhentos", "novecentos e cinquenta"],
  },
  { label: "Thousands", note: "mil alone, never um mil. Prices: R$ 1.500 is mil e quinhentos reais.", words: ["mil", "dois mil", "mil e quinhentos", "um milhão"] },
];
