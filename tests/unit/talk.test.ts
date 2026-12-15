import { describe, expect, it } from "vitest";
import { compareLine, joinHeard } from "../../lib/listen";
import { callSet } from "../../lib/sets";
import { buildTalkPrompt, cleanReply, focusFor, talkMessages, validateTalkInput, wordsForCall } from "../../lib/talk";
import { rankVoice, sentences, voicesFor } from "../../lib/voices";

const a = (content: string) => ({ role: "assistant", content });
const u = (content: string) => ({ role: "user", content });
const ok = { lang: "pt", scene: "free", level: "new", turns: [] as unknown[] };

describe("validateTalkInput", () => {
  it("takes an empty call and one that alternates", () => {
    expect(validateTalkInput(ok).turns).toEqual([]);
    expect(validateTalkInput({ ...ok, turns: [a("Oi!"), u("oi")] }).turns).toHaveLength(2);
    expect(validateTalkInput({ ...ok, lesson: 3 }).lesson?.n).toBe(3);
  });
  it("refuses anything else", () => {
    for (const bad of [
      null,
      { ...ok, scene: "x" },
      { ...ok, level: "x" },
      { ...ok, lang: "fr" },
      { ...ok, lang: "es", lesson: 3 },
      { ...ok, lesson: 99 },
      { ...ok, turns: [u("oi")] },
      { ...ok, turns: [a("Oi!")] },
      { ...ok, turns: [a("Oi!"), u("  ")] },
      { ...ok, turns: [{ role: "system", content: "x" }, u("oi")] },
    ])
      expect(() => validateTalkInput(bad)).toThrow();
  });
  it("keeps the recent part of a long call, still starting on the tutor, and caps a line", () => {
    const turns = Array.from({ length: 60 }, (_, i) => (i % 2 ? u(`u${i}`) : a(`a${i}`)));
    const out = validateTalkInput({ ...ok, turns }).turns;
    expect(out).toHaveLength(40);
    expect(out[0]).toEqual(a("a20"));
    expect(validateTalkInput({ ...ok, turns: [a("Oi"), u("x".repeat(5000))] }).turns[1].content).toHaveLength(1000);
    expect(talkMessages(out as never)[0].role).toBe("user");
  });
});

describe("buildTalkPrompt", () => {
  const ctx = { lang: "pt" as const, accent: "pt-BR", name: "Ana", focus: null, words: [{ text: "a conta", meaning: "check" }] };
  it("is Brazilian, knows her words and the lesson", () => {
    const p = buildTalkPrompt(ctx, validateTalkInput({ ...ok, lesson: 1 }));
    expect(p).toContain("São Paulo");
    expect(p).toContain("a conta (check)");
    expect(p).toContain("Que bife gostoso");
    expect(p).toContain("Spanish will leak in");
  });
  it("stays Spanish for Spanish", () => {
    const p = buildTalkPrompt({ ...ctx, lang: "es", accent: "es-ES", focus: "ser vs estar" }, validateTalkInput(ok));
    expect(p).toContain("vosotros");
    expect(p).toContain("ser vs estar");
    expect(p).not.toContain("Portuguese");
  });
});

describe("focusFor", () => {
  const links = [{ tutor_id: "br", language: "pt" }, { tutor_id: "daniel", language: "es" }];
  const by = (id: string | null) => ({ focus: "x", focus_updated_by: id });
  it("uses a tutor's focus only for what they teach", () => {
    expect(focusFor("pt", by("br"), "me", links)).toBe("x");
    expect(focusFor("es", by("br"), "me", links)).toBeNull();
    expect(focusFor("es", by("daniel"), "me", links)).toBe("x");
    expect(focusFor("pt", by("daniel"), "me", links)).toBeNull();
    expect(focusFor("es", by("me"), "me", links)).toBe("x");
  });
});

describe("cleanReply", () => {
  const raw = (better: string) => ({ reply: "Oi!", reply_en: "Hi!", correction: { better, better_en: "x", why: "y" }, hint: { text: "oi", en: "hi" } });
  it("keeps a real correction", () => {
    expect(cleanReply(raw("Estou cansada."), "eu sou cansada").correction?.better).toBe("Estou cansada.");
  });
  it("drops one that only adds accents or punctuation, or that answers nothing", () => {
    expect(cleanReply(raw("Você está bem?"), "voce esta bem").correction).toBeNull();
    expect(cleanReply(raw("Não, obrigada. É difícil, informação de São Paulo."), "nao obrigada e dificil informacao de sao paulo").correction).toBeNull();
    expect(cleanReply(raw("Estou bem"), null).correction).toBeNull();
  });
  it("survives missing parts but not a missing reply", () => {
    expect(cleanReply({ reply: "Oi!" }, "oi")).toEqual({ reply: "Oi!", replyEn: "", correction: null, hint: null });
    expect(() => cleanReply({}, "oi")).toThrow();
    expect(() => cleanReply(null, "oi")).toThrow();
  });
});

it("wordsForCall puts missed words first, then the newest, and skips grammar", () => {
  const item = (id: string, created_at: string, kind = "word") => ({ id, kind, text: id, meaning: id, created_at });
  const items = [item("old", "2026-01-01"), item("new", "2026-03-01"), item("missed", "2026-01-02"), item("rule", "2026-04-01", "grammar")];
  expect(wordsForCall(items, ["missed"]).map((w) => w.text)).toEqual(["missed", "new", "old"]);
  expect(wordsForCall(items, [], 1)).toHaveLength(1);
});

describe("listening", () => {
  const r = (transcript: string, isFinal = true) => ({ transcript, isFinal });
  it("joins pieces, and does not double what Android repeats", () => {
    expect(joinHeard([r("que bife"), r(" gostoso", false)])).toBe("que bife gostoso");
    expect(joinHeard([r("que"), r("que bife"), r("que bife gostoso")])).toBe("que bife gostoso");
  });
  it("forgives accents, punctuation, digits and spoken short forms", () => {
    expect(compareLine("Você está bem?", "voce ta bem").good).toBe(true);
    expect(compareLine("Quatro moedinhas.", "4 moedinhas").good).toBe(true);
  });
  it("hears por que, por quê and porque as one", () => {
    for (const h of ["porque", "por que", "por quê"]) expect(compareLine("Por quê?", h).good, h).toBe(true);
    expect(compareLine("Não acredito. Por quê?", "não acredito porque").good).toBe(true);
    expect(compareLine("Por quê?", "por que").words.map((w) => w.w)).toEqual(["Por quê?"]);
  });
  it("marks what was missed, in order", () => {
    const out = compareLine("Vou pedir um monte então.", "vou um monte");
    expect(out.good).toBe(false);
    expect(out.words.filter((w) => !w.ok).map((w) => w.w)).toEqual(["pedir", "então."]);
    expect(compareLine("Oi", "").share).toBe(0);
  });
});

describe("voices", () => {
  const v = (name: string, lang: string) => ({ name, lang });
  it("never reads Brazilian Portuguese in a European voice", () => {
    expect(voicesFor([v("Joana", "pt-PT"), v("Luciana", "pt_BR"), v("Paulina", "es-MX")], "pt-BR").map((x) => x.name)).toEqual(["Luciana"]);
    expect(voicesFor([v("Monica", "es-ES"), v("Paulina", "es-MX"), v("Luciana", "pt-BR")], "es-MX")).toHaveLength(2);
  });
  it("prefers a real voice to a novelty one", () => {
    expect(rankVoice(v("Luciana", "pt-BR"), "pt-BR")).toBeGreaterThan(rankVoice(v("Eddy (Portuguese)", "pt-BR"), "pt-BR"));
  });
  it("explains in a good American English voice, not a novelty one", () => {
    expect(voicesFor([v("Daniel", "en-GB"), v("Samantha", "en-US"), v("Luciana", "pt-BR")], "en-US")).toHaveLength(2);
    expect(rankVoice(v("Samantha", "en-US"), "en-US")).toBeGreaterThan(rankVoice(v("Fred", "en-US"), "en-US"));
    expect(rankVoice(v("Samantha", "en-US"), "en-US")).toBeGreaterThan(rankVoice(v("Daniel", "en-GB"), "en-US"));
    expect(rankVoice(v("Fred", "en-US"), "en-US")).toBeLessThan(rankVoice(v("Karen", "en-AU"), "en-US"));
  });
  it("splits sentences without breaking prices", () => {
    expect(sentences("Oi! Tudo bem? São 1.500 reais.")).toEqual(["Oi!", "Tudo bem?", "São 1.500 reais."]);
    expect(sentences("«Oi» 😊")).toEqual(["Oi"]);
  });
});

describe("callSet", () => {
  const id = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
  it("makes one letter", () => {
    expect(callSet(id, "On a date", [{ better: "Estou cansada", betterEn: "I'm tired" }])).toMatchObject({
      key: `call:${id}`,
      items: [{ kind: "phrase", text: "Estou cansada", newName: "From your calls" }],
    });
  });
  it("refuses nothing, junk and a bad id", () => {
    expect(callSet(id, "x", [])).toBeNull();
    expect(callSet(id, "x", [{ better: "", betterEn: "a" }, null as never])).toBeNull();
    expect(callSet("x", "x", [{ better: "a", betterEn: "a" }])).toBeNull();
  });
});
