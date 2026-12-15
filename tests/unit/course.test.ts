import { describe, expect, it } from "vitest";
import { COURSE, courseLesson } from "../../lib/portuguese/course";
import {
  buildLessonPrompt,
  cleanLessonReply,
  courseSet,
  finishInput,
  LESSON_TOOL,
  LessonInputError,
  lessonMessages,
  lessonTurnText,
  nextLessonNumber,
  reviewFor,
  validateLessonInput,
} from "../../lib/course";

const one = courseLesson(1)!;

describe("the course", () => {
  it("is numbered from 1 with no gaps", () => {
    expect(COURSE.map((l) => l.n)).toEqual(COURSE.map((_, i) => i + 1));
    expect(COURSE.length).toBeGreaterThanOrEqual(12);
  });

  it("gives every lesson a goal, a grammar note and five to eight phrases", () => {
    for (const l of COURSE) {
      expect(l.title && l.goal && l.note).toBeTruthy();
      expect(l.phrases.length).toBeGreaterThanOrEqual(5);
      expect(l.phrases.length).toBeLessThanOrEqual(8);
      for (const [pt, en] of l.phrases) expect(pt.trim() && en.trim()).toBeTruthy();
    }
  });

  it("never repeats a phrase inside a lesson", () => {
    for (const l of COURSE) expect(new Set(l.phrases.map(([pt]) => pt.toLowerCase())).size).toBe(l.phrases.length);
  });

  it("speaks as a woman and writes no em dashes", () => {
    expect(JSON.stringify(COURSE.map((l) => l.phrases))).not.toMatch(/obrigado\b/i);
    const all = JSON.stringify(COURSE);
    expect(all).not.toContain("—");
  });

  it("finds a lesson by number and nothing else", () => {
    expect(courseLesson(1)?.n).toBe(1);
    expect(courseLesson(0)).toBeNull();
    expect(courseLesson(COURSE.length + 1)).toBeNull();
    expect(courseLesson(1.5)).toBeNull();
  });
});

const done = (lesson: number, missed: string[] = [], day = lesson) => ({
  lesson,
  missed,
  finished_at: `2026-12-${String(day).padStart(2, "0")}T12:00:00Z`,
});

describe("what comes next", () => {
  it("starts at the first lesson", () => expect(nextLessonNumber([])).toBe(1));
  it("is the lowest lesson not yet done", () => expect(nextLessonNumber([done(1), done(2), done(4)])).toBe(3));
  it("is nothing once every lesson is done", () => expect(nextLessonNumber(COURSE.map((l) => done(l.n)))).toBeNull());
  it("ignores lessons the course no longer has", () => expect(nextLessonNumber([done(1), done(999)])).toBe(2));
});

describe("review", () => {
  it("brings back what she missed in her last two lessons, newest first", () => {
    const progress = [done(1, ["a"], 1), done(2, ["b", "c"], 2), done(3, ["d"], 3)];
    expect(reviewFor(progress, 4)).toEqual(["d", "b", "c"]);
  });

  it("leaves out the lesson she is about to do again", () => {
    expect(reviewFor([done(1, ["a"], 1), done(2, ["b"], 2)], 2)).toEqual(["a"]);
  });

  it("keeps it short and without repeats", () => {
    const progress = [done(1, ["a", "b", "c", "d"], 1), done(2, ["a", "e", "f", "g"], 2)];
    expect(reviewFor(progress, 3)).toEqual(["a", "e", "f", "g", "b", "c"]);
  });
});

describe("what the browser sends", () => {
  const turns = [
    { role: "assistant", content: "Hi" },
    { role: "user", content: "oi" },
  ];

  it("takes a lesson number and the conversation so far", () => {
    expect(validateLessonInput({ lesson: 1, turns: [] })).toEqual({ lesson: one, turns: [] });
    expect(validateLessonInput({ lesson: 1, turns }).turns).toHaveLength(2);
  });

  it("refuses a lesson that doesn't exist", () => {
    expect(() => validateLessonInput({ lesson: 999, turns: [] })).toThrow(LessonInputError);
    expect(() => validateLessonInput({ lesson: "1; drop", turns: [] })).toThrow(LessonInputError);
  });

  it("refuses turns out of order or ending on the tutor", () => {
    expect(() => validateLessonInput({ lesson: 1, turns: [turns[1], turns[0]] })).toThrow(LessonInputError);
    expect(() => validateLessonInput({ lesson: 1, turns: [turns[0]] })).toThrow(LessonInputError);
  });

  it("keeps a long lesson's recent part, still starting on the tutor", () => {
    const long = Array.from({ length: 200 }, (_, i) => ({ role: i % 2 ? "user" : "assistant", content: `t${i}` }));
    const kept = validateLessonInput({ lesson: 1, turns: long }).turns;
    expect(kept.length).toBeLessThanOrEqual(120);
    expect(kept[0].role).toBe("assistant");
    expect(kept.at(-1)?.content).toBe("t199");
  });
});

describe("the lesson prompt", () => {
  const prompt = buildLessonPrompt({ lesson: one, review: ["mais devagar"], name: "Capri" });

  it("carries the lesson's phrases, goal and note", () => {
    for (const [pt, en] of one.phrases) {
      expect(prompt).toContain(pt);
      expect(prompt).toContain(en);
    }
    expect(prompt).toContain(one.goal);
    expect(prompt).toContain(one.note);
  });

  it("starts with what she missed last time, when there is any", () => {
    expect(prompt).toContain("mais devagar");
    expect(buildLessonPrompt({ lesson: one, review: [], name: null })).not.toMatch(/REVIEW/);
  });

  it("is Brazilian, from São Paulo", () => expect(prompt).toMatch(/São Paulo/));
  it("uses her name", () => expect(prompt).toContain("Capri"));
});

describe("the tutor's turn", () => {
  const raw = {
    say: [
      { lang: "en", text: "To say nice to meet you:" },
      { lang: "pt", text: "Prazer." },
      { lang: "fr", text: "Enchanté" },
      { lang: "en", text: "  " },
    ],
    expect: { pt: "Prazer", en: "Nice to meet you" },
    correction: null,
    done: false,
    missed: [],
  };

  it("keeps the spoken parts in order, each in English or Portuguese", () => {
    expect(cleanLessonReply(raw, one, [], null).say).toEqual([
      { lang: "en", text: "To say nice to meet you:" },
      { lang: "pt", text: "Prazer." },
    ]);
  });

  it("needs something to say", () => {
    expect(() => cleanLessonReply({ ...raw, say: [] }, one, [], null)).toThrow();
  });

  it("passes on what she should say now", () => {
    expect(cleanLessonReply(raw, one, [], null).expect).toEqual({ pt: "Prazer", en: "Nice to meet you" });
    expect(cleanLessonReply({ ...raw, expect: null }, one, [], null).expect).toBeNull();
  });

  it("drops a correction that only fixes accents or capitals", () => {
    const fix = { better: "Até logo", better_en: "See you later", why: "Accent" };
    expect(cleanLessonReply({ ...raw, correction: fix }, one, [], "ate logo").correction).toBeNull();
    expect(cleanLessonReply({ ...raw, correction: fix }, one, [], "ate luego").correction?.better).toBe("Até logo");
  });

  it("keeps only missed phrases that were in the lesson or the review, as written there", () => {
    const [pt] = one.phrases[0];
    const r = cleanLessonReply({ ...raw, done: true, missed: [pt.toUpperCase(), "mais devagar", "invented"] }, one, ["mais devagar"], null);
    expect(r.done).toBe(true);
    expect(r.missed).toEqual([pt, "mais devagar"]);
  });

  it("reports nothing missed until the lesson is done", () => {
    expect(cleanLessonReply({ ...raw, missed: [one.phrases[0][0]] }, one, [], null).missed).toEqual([]);
  });

  it("reads back as plain text for the history", () => {
    expect(lessonTurnText(cleanLessonReply(raw, one, [], null))).toBe("To say nice to meet you: Prazer.");
  });

  it("forces a reply with every field", () => {
    const schema = LESSON_TOOL.input_schema as { required: string[] };
    expect(schema.required).toEqual(expect.arrayContaining(["say", "expect", "correction", "done", "missed"]));
  });

  it("opens on an instruction, since she hasn't spoken yet", () => {
    expect(lessonMessages([])[0].role).toBe("user");
  });
});

describe("finishing", () => {
  it("keeps only missed phrases it can stand behind", () => {
    const [pt] = one.phrases[0];
    expect(finishInput(1, [pt, "nonsense", 4], ["mais devagar"])).toEqual({ lesson: one, missed: [pt] });
    expect(finishInput(1, ["mais devagar"], ["mais devagar"])?.missed).toEqual(["mais devagar"]);
    expect(finishInput(999, [], [])).toBeNull();
    expect(finishInput(1, "x", [])).toBeNull();
  });

  it("adds the lesson's phrases as one letter, leaving out ones she already has", () => {
    const [first, second] = one.phrases;
    const set = courseSet(one, [first[0].toUpperCase()])!;
    expect(set.key).toBe("course:1");
    expect(set.title).toBe(`Lesson 1: ${one.title}`);
    expect(set.items.map((i) => i.text)).not.toContain(first[0]);
    expect(set.items.find((i) => i.text === second[0])).toMatchObject({ meaning: second[1], newName: one.title });
  });

  it("adds nothing when she has them all", () => {
    expect(courseSet(one, one.phrases.map(([pt]) => pt))).toBeNull();
  });
});
