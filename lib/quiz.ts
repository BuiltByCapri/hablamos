// Quizzes. Pure: the page gathers her items, this builds the questions and
// checks the answers. A seeded random number generator makes a quiz
// repeatable, so tests can pin one down.
//
// Item questions (type, pick, gap) stand for one item in her material and
// record a result for it. Skill questions (conjugate, nationality) come from
// the conjugator and the countries table; they are scored but stand for no item.
//
// What differs between languages (verbs, pronouns, articles, how a country is
// put in a sentence) lives in a pack: lib/spanish/quiz-pack.ts and
// lib/portuguese/quiz-pack.ts.
import { blankOut } from "./letters";
import type { Lang } from "./language";
import { pluralNationality, type Country } from "./spanish/countries";
import type { Conjugation } from "./spanish/conjugate";
import { SPANISH } from "./spanish/quiz-pack";
import { PORTUGUESE } from "./portuguese/quiz-pack";

export type Skill = "countries" | "present";

/**
 * What a quiz covers. Letters are lesson ids, or "hand" for items added by
 * hand; topics are topic ids. Named so a homework row can store one later.
 */
export type QuizScope = { letters: string[]; topics: string[]; revisit: boolean; skills: Skill[] };

/** Everything the questions need to know about one language. */
export type QuizPack = {
  lang: Lang;
  /** A leading article, and a leading subject pronoun, in lowercase. */
  article: RegExp;
  subject: RegExp;
  /** The verbs "Present tense verbs" always covers, plus every verb in her material. */
  presentVerbs: string[];
  /** Evens out what may be written more than one way, like a subject pronoun the verb already gives away. */
  loosen?: (cleaned: string) => string;
  conjugate: (verb: string) => Conjugation | null;
  isInfinitive: (text: string, meaning: string) => boolean;
  isKnown: (verb: string) => boolean;
  /** The persons asked for this accent, as indexes into a conjugation's forms. */
  persons: (accent: string) => number[];
  /** The pronouns each person may be asked with. */
  pronouns: string[][];
  countries: Country[];
  plural: (c: Country, feminine: boolean) => string;
  women: string[];
  men: string[];
  sentence: {
    one: (name: string, c: Country) => string;
    two: (a: string, b: string, c: Country) => string;
    /** "She is Brazilian. She is ___.", answered with where she is from. */
    reverse: (woman: boolean, nationality: string, c: Country) => { prompt: string; answer: string };
  };
};

const PACKS: Record<Lang, QuizPack> = { es: SPANISH, pt: PORTUGUESE };
export const packFor = (lang: Lang): QuizPack => PACKS[lang];

export const SKILLS: { id: Skill; label: string }[] = [
  { id: "countries", label: "Nationalities: he, she, they" },
  { id: "present", label: "Present tense verbs" },
];

export type QuizItem = {
  id: string;
  kind: string;
  text: string;
  meaning: string;
  example: string | null;
  lesson_id?: string | null;
  topic_id?: string;
};

export type QuestionType = "type" | "pick" | "gap" | "conjugate" | "nationality";

export type Question = {
  /** Unique within a quiz. */
  key: string;
  type: QuestionType;
  /** The item this question stands for, or null for a skill question. */
  itemId: string | null;
  prompt: string;
  promptLang: Lang | "en";
  /** The expected answer, as shown when she misses. */
  answer: string;
  answerLang: Lang | "en";
  /** Other right answers, never shown. */
  also?: string[];
  /** Pick: four choices, one of them the answer. */
  choices?: string[];
  /** Gap: the meaning, as a hint under the sentence. */
  hint?: string;
  /** One short line of why, for conjugation and nationality. */
  why?: string;
  verb?: string;
  /** Index into the conjugation's forms. */
  person?: number;
};

export const HAND_LETTER = "hand";

// ---------------------------------------------------------------- random

/** mulberry32: small, fast, and the same sequence for the same seed. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const pickOne = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)];

// ---------------------------------------------------------------- scope

/** Items in any chosen letter or topic, or to revisit. Skills select no items. */
export function selectItems<I extends QuizItem>(scope: QuizScope, items: I[], revisitIds: string[]): I[] {
  const letters = new Set(scope.letters);
  const topics = new Set(scope.topics);
  const revisit = new Set(scope.revisit ? revisitIds : []);
  return items.filter(
    (i) =>
      (i.lesson_id ? letters.has(i.lesson_id) : letters.has(HAND_LETTER)) ||
      (i.topic_id != null && topics.has(i.topic_id)) ||
      revisit.has(i.id),
  );
}

// ---------------------------------------------------------------- answers

const EN_ARTICLE = /^(the|a|an)\s+/;

/** Lowercase, no ¿¡?!, commas or final period, single spaces. Accents stay: they count. */
function clean(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[¿¡?!]/g, "")
    .replace(/,(?=\d{3}\b)/g, "")
    .replace(/,/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[.…]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Every way the expected answer may be written: the whole, and each part split on / · ; */
function alternatives(answer: string, lang: Lang | "en"): string[] {
  const parts = [answer, ...answer.split(/[/·;]/)];
  const out = new Set<string>();
  for (const p of parts) {
    let c = clean(p);
    c = lang === "en" ? englishForm(c) : (packFor(lang).loosen?.(c) ?? c);
    if (c) out.add(c);
  }
  return [...out];
}

const CONTRACTIONS: [RegExp, string][] = [
  [/\bcan't\b|\bcan not\b/g, "cannot"],
  [/\bwon't\b/g, "will not"],
  [/n't\b/g, " not"],
  [/'m\b/g, " am"],
  [/'re\b/g, " are"],
  [/'ve\b/g, " have"],
  [/'ll\b/g, " will"],
  [/\b(it|that|what|where|who|how|there|here|he|she)'s\b/g, "$1 is"],
];

/** English: no parenthetical notes, "to" optional, contractions written out. */
function englishForm(s: string): string {
  return CONTRACTIONS.reduce((t, [from, to]) => t.replace(from, to), s)
    .replace(/\([^)]*\)/g, "")
    .replace(/^to\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type Mark = { ch: string; wrong: boolean };

/**
 * The expected answer letter by letter, each marked wrong when it is not part
 * of the longest run the two share in order. Case does not count here either.
 */
export function diffMarks(expected: string, given: string): Mark[] {
  const e = [...expected];
  const g = [...given];
  const el = e.map((c) => c.toLowerCase());
  const gl = g.map((c) => c.toLowerCase());
  const n = e.length;
  const m = g.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = el[i] === gl[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const marks: Mark[] = [];
  let i = 0;
  let j = 0;
  while (i < n) {
    if (j < m && el[i] === gl[j] && dp[i][j] === dp[i + 1][j + 1] + 1) {
      marks.push({ ch: e[i], wrong: false });
      i++;
      j++;
    } else if (j < m && dp[i][j + 1] >= dp[i + 1][j]) {
      j++;
    } else {
      marks.push({ ch: e[i], wrong: e[i].trim() !== "" });
      i++;
    }
  }
  return marks;
}

/**
 * Right when what she wrote matches the answer after trimming, collapsing
 * spaces and ignoring case. Accents count. A leading article she added is
 * ignored only when the answer has none. English accepts any listed meaning.
 */
export function checkAnswer(q: Question, given: string): { right: boolean; marks: Mark[] } {
  let g = clean(given);
  g = q.answerLang === "en" ? englishForm(g) : (packFor(q.answerLang).loosen?.(g) ?? g);
  if (q.type === "conjugate" && q.answerLang !== "en") g = g.replace(packFor(q.answerLang).subject, "");
  const article = q.answerLang === "en" ? EN_ARTICLE : packFor(q.answerLang).article;
  const right =
    g !== "" &&
    [q.answer, ...(q.also ?? [])].flatMap((a) => alternatives(a, q.answerLang)).some((alt) => {
      const mine = article.test(alt) ? g : g.replace(article, "");
      return mine === alt;
    });
  if (right) return { right, marks: [...q.answer].map((ch) => ({ ch, wrong: false })) };
  return { right, marks: diffMarks(q.answer, given.trim()) };
}

// ---------------------------------------------------------------- nationality

export type Who = "m" | "f" | "mp" | "fp" | "mixed";

/** The nationality that agrees with who is described. Mixed groups take the masculine plural. */
export function agreeingForm(c: Country, who: Who, plural: QuizPack["plural"] = pluralNationality): string {
  if (who === "m") return c.masculine;
  if (who === "f") return c.feminine;
  return plural(c, who === "fp");
}

function twoOf(names: string[], rng: () => number): [string, string] {
  const [a, b] = shuffle(names, rng);
  return [a, b];
}

function nationalityQuestion(pack: QuizPack, c: Country, rng: () => number): Question {
  const form = pickOne(["f", "f", "m", "fp", "mixed", "mp", "reverse", "reverse"] as const, rng);
  const base = { key: `nat:${c.country}`, type: "nationality" as const, itemId: null, promptLang: pack.lang, answerLang: pack.lang };
  if (form === "reverse") {
    const woman = rng() < 0.5;
    const nat = woman ? c.feminine : c.masculine;
    return { ...base, ...pack.sentence.reverse(woman, nat, c), why: `${nat} is someone from ${c.country}.` };
  }
  const answer = agreeingForm(c, form, pack.plural);
  const also = c.also?.map((o) => agreeingForm({ ...c, ...o }, form, pack.plural));
  if (form === "f" || form === "m") {
    const name = pickOne(form === "f" ? pack.women : pack.men, rng);
    const same = c.masculine === c.feminine;
    const why = same
      ? `${c.masculine} is the same for a man and a woman.`
      : form === "f"
        ? `${name} is a woman, so ${c.masculine} becomes ${c.feminine}.`
        : `${name} is a man: ${c.masculine}. For a woman it would be ${c.feminine}.`;
    return { ...base, prompt: pack.sentence.one(name, c), answer, also, why };
  }
  const [a, b] =
    form === "fp" ? twoOf(pack.women, rng) : form === "mp" ? twoOf(pack.men, rng) : ([pickOne(pack.men, rng), pickOne(pack.women, rng)] as [string, string]);
  const why =
    form === "fp"
      ? `Two women take the feminine plural: ${answer}.`
      : form === "mp"
        ? `Two men take the masculine plural: ${answer}.`
        : `A man and a woman together take the masculine plural: ${answer}.`;
  return { ...base, prompt: pack.sentence.two(a, b, c), answer, also, why };
}

// ---------------------------------------------------------------- conjugation

function conjugateQuestion(pack: QuizPack, verb: string, person: number, rng: () => number): Question | null {
  const c = pack.conjugate(verb);
  if (!c) return null;
  const pronouns = pack.pronouns[person];
  const who = pronouns.length === 1 ? pronouns[0] : pickOne(pronouns, rng);
  const answer = c.forms[person];
  let why: string;
  if (c.irregular) {
    why = `${c.verb} is irregular in the present: ${who} ${answer}.`;
  } else {
    const base = c.reflexive ? c.verb.replace(/-?se$/, "") : c.verb;
    const ending = base.slice(-2);
    const stem = base.slice(0, -2);
    const form = c.reflexive ? answer.split(" ")[1] : answer;
    why = form.startsWith(stem)
      ? `Regular -${ending}: ${stem}- plus -${form.slice(stem.length)}.`
      : `Regular -${ending}, with a spelling change to keep the sound: ${form}.`;
  }
  if (c.reflexive) why += ` The pronoun ${answer.split(" ")[0]} comes first.`;
  return {
    key: `conj:${c.verb}:${person}`,
    type: "conjugate",
    itemId: null,
    prompt: `${who} + ${c.verb}`,
    promptLang: pack.lang,
    answer,
    answerLang: pack.lang,
    why,
    verb: c.verb,
    person,
  };
}

/**
 * The infinitives among these items that can be quizzed, as the conjugator
 * spells them. A verb whose forms are not known to be right (a stem changer
 * missing from the irregular table) is left out, so a right answer is never
 * marked wrong.
 */
export function verbsIn(items: QuizItem[], lang: Lang = "es"): string[] {
  const pack = packFor(lang);
  const out = new Set<string>();
  for (const i of items) {
    if (i.kind === "grammar") continue;
    const text = i.text.trim().replace(/^to\s+/i, "");
    if (pack.isInfinitive(text, i.meaning) && pack.isKnown(text)) out.add(pack.conjugate(text)!.verb);
  }
  return [...out];
}

// ---------------------------------------------------------------- items

/** Finds the cards that share a prompt with one: the same word with two meanings, or two words for one. */
function twinFinder(pack: QuizPack, all: QuizItem[]) {
  const index = (side: "text" | "meaning", lang: Lang | "en") => {
    const by = new Map<string, QuizItem[]>();
    for (const i of all) for (const a of alternatives(i[side], lang)) by.set(a, [...(by.get(a) ?? []), i]);
    return (item: QuizItem) => new Set(alternatives(item[side], lang).flatMap((a) => by.get(a) ?? []).filter((i) => i.id !== item.id));
  };
  return { text: index("text", pack.lang), meaning: index("meaning", "en") };
}

function itemQuestion(pack: QuizPack, item: QuizItem, pool: QuizItem[], twins: ReturnType<typeof twinFinder>, rng: () => number): Question {
  // Whatever answers the same prompt is right too, and never offered as a wrong choice.
  const same = { toTarget: twins.meaning(item), toEnglish: twins.text(item) };
  const options: (() => Question | null)[] = [];
  const type = (toTarget: boolean): Question => ({
    key: `item:${item.id}`,
    type: "type",
    itemId: item.id,
    prompt: toTarget ? item.meaning : item.text,
    promptLang: toTarget ? "en" : pack.lang,
    answer: toTarget ? item.text : item.meaning,
    answerLang: toTarget ? pack.lang : "en",
    also: [...(toTarget ? same.toTarget : same.toEnglish)].map((i) => (toTarget ? i.text : i.meaning)),
  });
  options.push(() => type(true), () => type(false));

  for (const toTarget of [true, false]) {
    const side = (i: QuizItem) => (toTarget ? i.text : i.meaning);
    const answer = side(item);
    const seen = new Set([clean(answer)]);
    const distractors: string[] = [];
    // Same topic first, so "6" is not asked against a country.
    const candidates = shuffle(pool, rng).sort((x, y) => Number(y.topic_id === item.topic_id) - Number(x.topic_id === item.topic_id));
    for (const other of candidates) {
      if (other.id === item.id || other.kind !== item.kind) continue;
      if ([...(toTarget ? same.toTarget : same.toEnglish)].some((t) => t.id === other.id)) continue;
      const s = side(other);
      if (seen.has(clean(s))) continue;
      seen.add(clean(s));
      distractors.push(s);
      if (distractors.length === 3) break;
    }
    if (distractors.length === 3) {
      const choices = shuffle([answer, ...distractors], rng);
      options.push(() => ({
        key: `item:${item.id}`,
        type: "pick",
        itemId: item.id,
        prompt: toTarget ? item.meaning : item.text,
        promptLang: toTarget ? "en" : pack.lang,
        answer,
        answerLang: toTarget ? pack.lang : "en",
        choices,
      }));
    }
  }

  if (item.example) {
    const bare = item.text.trim().replace(new RegExp(pack.article, "i"), "");
    const withBare = blankOut(item.example, bare, pack.lang);
    const gap = withBare ?? blankOut(item.example, item.text, pack.lang);
    if (gap) {
      options.push(() => ({
        key: `item:${item.id}`,
        type: "gap",
        itemId: item.id,
        prompt: gap,
        promptLang: pack.lang,
        answer: withBare ? bare : item.text.trim(),
        answerLang: pack.lang,
        hint: item.meaning,
      }));
    }
  }
  return pickOne(options, rng)()!;
}

// ---------------------------------------------------------------- the quiz

export type BuildOptions = {
  /** Which language the items are in. Spanish when not given. */
  lang?: Lang;
  /** Items in the chosen scope (see selectItems). */
  items: QuizItem[];
  skills: Skill[];
  length: number | "all";
  /** The student's accent: vosotros is asked only for es-ES. */
  accent: string;
  seed: number;
  /** All her items, for the verbs "Present tense verbs" adds. */
  materialItems?: QuizItem[];
};

/** Takes one from each source in turn, so a short quiz still mixes them. */
function interleave<T>(sources: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(0, ...sources.map((s) => s.length));
  for (let i = 0; i < max; i++) for (const s of sources) if (i < s.length) out.push(s[i]);
  return out;
}

export function buildQuiz(opts: BuildOptions): Question[] {
  const rng = makeRng(opts.seed);
  const pack = packFor(opts.lang ?? "es");
  const persons = pack.persons(opts.accent);
  const studied = opts.items.filter((i) => i.kind === "word" || i.kind === "phrase");

  const twins = twinFinder(pack, [...new Map([...(opts.materialItems ?? []), ...opts.items].filter((i) => i.kind !== "grammar").map((i) => [i.id, i])).values()]);
  const itemQs = shuffle(studied, rng).map((i) => itemQuestion(pack, i, studied, twins, rng));

  const scopeVerbs = verbsIn(opts.items, pack.lang);
  let verbQs: Question[];
  if (opts.skills.includes("present")) {
    const verbs = [...new Set([...pack.presentVerbs, ...verbsIn(opts.materialItems ?? [], pack.lang), ...scopeVerbs])];
    verbQs = verbs.flatMap((v) => persons.map((p) => conjugateQuestion(pack, v, p, rng))).filter((q): q is Question => q !== null);
  } else {
    verbQs = scopeVerbs.map((v) => conjugateQuestion(pack, v, pickOne(persons, rng), rng)).filter((q): q is Question => q !== null);
  }

  const countryQs = opts.skills.includes("countries") ? pack.countries.map((c) => nationalityQuestion(pack, c, rng)) : [];

  const all = interleave([itemQs, shuffle(verbQs, rng), shuffle(countryQs, rng)]);
  const chosen = opts.length === "all" ? all : all.slice(0, opts.length);
  return shuffle(chosen, rng);
}
