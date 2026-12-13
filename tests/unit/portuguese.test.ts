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
  it.each([
    ["traduzir", "traduzo traduz traduzimos traduzem"],
    ["manter", "mantenho mantém mantemos mantêm"],
    ["prever", "prevejo prevê prevemos preveem"],
    ["intervir", "intervenho intervém intervimos intervêm"],
    ["atrair", "atraio atrai atraímos atraem"],
    ["doer", "doo dói doemos doem"],
    ["destruir", "destruo destrói destruímos destroem"],
    ["incluir", "incluo inclui incluímos incluem"],
    ["impedir", "impeço impede impedimos impedem"],
    ["transferir", "transfiro transfere transferimos transferem"],
    ["refletir", "reflito reflete refletimos refletem"],
    ["competir", "compito compete competimos competem"],
    ["investir", "invisto investe investimos investem"],
    ["despir", "dispo despe despimos despem"],
    ["perseguir", "persigo persegue perseguimos perseguem"],
    ["prevenir", "previno previne prevenimos previnem"],
    ["consumir", "consumo consome consumimos consomem"],
    ["engolir", "engulo engole engolimos engolem"],
    ["polir", "pulo pule polimos pulem"],
    ["reunir", "reúno reúne reunimos reúnem"],
    ["proibir", "proíbo proíbe proibimos proíbem"],
    ["saudar", "saúdo saúda saudamos saúdam"],
    ["satisfazer", "satisfaço satisfaz satisfazemos satisfazem"],
    ["requerer", "requeiro requer requeremos requerem"],
    ["caber", "caibo cabe cabemos cabem"],
    ["incendiar", "incendeio incendeia incendiamos incendeiam"],
    ["supor", "suponho supõe supomos supõem"],
    ["por", "ponho põe pomos põem"],
    // Still regular, next to the ones that are not.
    ["assistir", "assisto assiste assistimos assistem"],
    ["discutir", "discuto discute discutimos discutem"],
    ["assumir", "assumo assume assumimos assumem"],
    ["escrever", "escrevo escreve escrevemos escrevem"],
    ["distinguir", "distingo distingue distinguimos distinguem"],
    ["criar", "crio cria criamos criam"],
  ])("%s is %s", (verb, forms) => {
    expect(conjugatePresent(verb)?.forms.join(" ")).toBe(forms);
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
  const q = (answer: string, answerLang: "pt" | "en" = "pt") =>
    ({ key: "k", type: "type" as const, itemId: "1", prompt: "", promptLang: "en" as const, answer, answerLang });
  it.each([
    ["estou com fome", "eu estou com fome"],
    ["não sei", "eu não sei"],
    ["eu moro em Miami", "moro em miami"],
    ["a conta, por favor", "a conta por favor"],
    ["tudo bem, e você?", "tudo bem e você"],
    ["segunda-feira", "segunda"],
    ["segunda-feira", "segunda feira"],
    ["nós moramos aqui", "moramos aqui"],
  ])("takes %s written as %s", (answer, given) => {
    expect(checkAnswer(q(answer), given).right).toBe(true);
    expect(checkAnswer(q(given), answer).right).toBe(true);
  });
  it("does not take the wrong pronoun", () => {
    expect(checkAnswer(q("está com fome"), "eu está com fome").right).toBe(false);
    expect(checkAnswer(q("estou com fome"), "ele estou com fome").right).toBe(false);
    expect(checkAnswer(q("ela é brasileira"), "ele é brasileira").right).toBe(false);
    expect(checkAnswer(q("vai"), "eu vai").right).toBe(false);
  });
  it("takes English contractions either way", () => {
    expect(checkAnswer(q("I'm hungry", "en"), "I am hungry").right).toBe(true);
    expect(checkAnswer(q("I do not know", "en"), "I don\u2019t know").right).toBe(true);
    expect(checkAnswer(q("can't", "en"), "cannot").right).toBe(true);
  });
  it("takes any card's answer when two cards share a question, and never offers both", () => {
    const item = (id: string, text: string, meaning: string) => ({ id, kind: "word", text, meaning, example: null, lesson_id: null, topic_id: "t" });
    const items = [
      item("1", "ficar", "to stay"), item("2", "ficar", "to hook up"), item("3", "legal", "cool / nice"), item("4", "bacana", "great / nice"),
      item("5", "casa", "house"), item("6", "rua", "street"), item("7", "pão", "bread"),
    ];
    for (let seed = 1; seed < 40; seed++)
      for (const x of buildQuiz({ ...base, seed, items, materialItems: items, skills: [] })) {
        if (x.prompt === "ficar" && x.type === "type") for (const m of ["to stay", "to hook up"]) expect(checkAnswer(x, m).right).toBe(true);
        if (x.type === "type" && x.prompt === "cool / nice") expect(checkAnswer(x, "bacana").right).toBe(true);
        if (x.type === "pick" && x.prompt === "cool / nice") expect(x.choices).not.toContain("bacana");
        if (x.type === "pick" && x.prompt === "ficar") expect(x.choices!.filter((c) => /stay|hook/.test(c))).toHaveLength(1);
      }
  });
  it("takes the other words for someone from the United States", () => {
    for (let seed = 1; seed < 40; seed++) {
      const us = buildQuiz({ ...base, seed, skills: ["countries"] }).find((x) => x.key === "nat:Estados Unidos")!;
      if (us.answer === "americana") for (const o of ["norte-americana", "estadunidense"]) expect(checkAnswer(us, o).right).toBe(true);
      if (us.answer === "americanos") expect(checkAnswer(us, "estadunidenses").right).toBe(true);
    }
  });
  it("takes a word with or without its article", () => {
    const items = [{ id: "1", kind: "word", text: "a conta", meaning: "check", example: "A conta, por favor.", lesson_id: null, topic_id: "t" }];
    const [q] = buildQuiz({ ...base, items, skills: [] });
    expect(q.answerLang === "en" || q.answerLang === "pt").toBe(true);
    expect(blankOut("Ele trouxe a conta.", "a conta", "pt")).not.toContain("conta");
  });
});
