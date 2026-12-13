import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { conjugatePresent, isKnownConjugation, KNOWN_REGULAR } from "../../lib/portuguese/conjugate";
import { COUNTRIES, fromCountry, pluralNationality } from "../../lib/portuguese/countries";
import { audioPath, LESSONS, lessonSet } from "../../lib/portuguese/lessons";
import { starterSets } from "../../lib/portuguese/sets";
import { buildQuiz, checkAnswer } from "../../lib/quiz";
import { blankOut } from "../../lib/letters";

describe("conjugation", () => {
  it.each([
    ["falar", ["falo", "fala", "falamos", "falam"]],
    ["comer", ["como", "come", "comemos", "comem"]],
    ["abrir", ["abro", "abre", "abrimos", "abrem"]],
    ["ser", ["sou", "é", "somos", "são"]],
    ["ir", ["vou", "vai", "vamos", "vão"]],
    ["ter", ["tenho", "tem", "temos", "têm"]],
    ["fazer", ["faço", "faz", "fazemos", "fazem"]],
    ["poder", ["posso", "pode", "podemos", "podem"]],
    ["conhecer", ["conheço", "conhece", "conhecemos", "conhecem"]],
    ["chamar-se", ["me chamo", "se chama", "nos chamamos", "se chamam"]],
  ])("%s", (verb, forms) => {
    expect(conjugatePresent(verb)?.forms).toEqual(forms);
  });
  it("leaves non-verbs alone", () => {
    expect(conjugatePresent("mesa")).toBeNull();
  });
  it("every verb it vouches for conjugates", () => {
    for (const v of KNOWN_REGULAR) expect(isKnownConjugation(v), v).toBe(true);
  });
});

describe("countries", () => {
  const by = (en: string) => COUNTRIES.find((c) => c.english === en)!;
  it("joins de with the article", () => {
    expect(fromCountry(by("Brazil"))).toBe("do Brasil");
    expect(fromCountry(by("United States"))).toBe("dos Estados Unidos");
    expect(fromCountry(by("Portugal"))).toBe("de Portugal");
  });
  it("makes plurals", () => {
    expect(pluralNationality(by("Brazil"), true)).toBe("brasileiras");
    expect(pluralNationality(by("Spain"))).toBe("espanhóis");
  });
});

describe("material", () => {
  const sets = [...starterSets(), ...LESSONS.map(lessonSet)];
  it("fits what add_sets accepts", () => {
    expect(new Set(sets.map((s) => s.key)).size).toBe(sets.length);
    expect(starterSets().reduce((n, s) => n + s.items.length, 0)).toBeLessThanOrEqual(1000);
    for (const s of sets) {
      expect(s.items.length).toBeGreaterThan(0);
      expect(new Set(s.items.map((i) => i.text)).size, s.title).toBe(s.items.length);
      for (const i of s.items) {
        expect(i.text.trim() && i.meaning.trim()).toBeTruthy();
        expect(i.text + i.meaning + (i.example ?? "")).not.toMatch(/—|undefined/);
      }
    }
  });
  it("has a recording for every lesson", () => {
    expect(LESSONS).toHaveLength(10);
    for (const l of LESSONS) expect(existsSync(`public${audioPath(l.n)}`)).toBe(true);
  });
});

describe("the quiz in Portuguese", () => {
  const base = { lang: "pt" as const, accent: "pt-BR", length: "all" as const, seed: 3, items: [], materialItems: [] };
  it("asks verbs in four persons", () => {
    const qs = buildQuiz({ ...base, skills: ["present"] });
    expect(qs.length).toBeGreaterThan(20);
    for (const q of qs) {
      expect(q.promptLang).toBe("pt");
      expect(q.prompt).toMatch(/^(eu|você|ele|ela|a gente|nós|vocês|eles|elas) \+ /);
      expect(checkAnswer(q, q.answer).right).toBe(true);
    }
    const we = qs.find((q) => q.prompt.startsWith("nós"))!;
    expect(checkAnswer(we, `nós ${we.answer}`).right).toBe(true);
  });
  it("asks where people are from, article and all", () => {
    const qs = buildQuiz({ ...base, skills: ["countries"] });
    expect(qs).toHaveLength(COUNTRIES.length);
    for (const q of qs) {
      expect(q.prompt).toContain("___");
      expect(q.prompt).not.toMatch(/\bde (o|a|os) [A-Z]|undefined|\bes\b/);
    }
  });
  it("takes a word with or without its article", () => {
    const items = [{ id: "1", kind: "word", text: "a conta", meaning: "check", example: "A conta, por favor.", lesson_id: null, topic_id: "t" }];
    const [q] = buildQuiz({ ...base, items, skills: [] });
    expect(q.answerLang === "en" || q.answerLang === "pt").toBe(true);
    expect(blankOut("Ele trouxe a conta.", "a conta", "pt")).not.toContain("conta");
  });
});
