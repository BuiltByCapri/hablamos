import { describe, expect, it, vi } from "vitest";
import { assessPronunciation, gradeWord, parseAssessment, parsePronounceQuery, PronounceInputError } from "../../lib/pronounce";
import { downsample, encodeWav, trueRate } from "../../lib/wav";

const env = { AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "eastus" };

describe("encodeWav", () => {
  it("writes 16-bit mono PCM with a correct header", () => {
    const wav = new DataView(encodeWav(new Float32Array([0, 1, -1, 0.5]), 16000));
    const tag = (o: number) => String.fromCharCode(...new Uint8Array(wav.buffer, o, 4));
    expect(tag(0)).toBe("RIFF");
    expect(tag(8)).toBe("WAVE");
    expect(tag(36)).toBe("data");
    expect(wav.getUint16(22, true)).toBe(1);
    expect(wav.getUint32(24, true)).toBe(16000);
    expect(wav.getUint16(34, true)).toBe(16);
    expect(wav.getUint32(40, true)).toBe(8);
    expect(wav.getInt16(44, true)).toBe(0);
    expect(wav.getInt16(46, true)).toBe(32767);
    expect(wav.getInt16(48, true)).toBe(-32768);
  });
});

describe("downsample", () => {
  it("averages down to the lower rate", () => {
    const out = downsample(new Float32Array([1, 1, 1, 0, 0, 0]), 48000, 16000);
    expect(Array.from(out)).toEqual([1, 0]);
  });

  it("leaves audio already at the rate alone", () => {
    const a = new Float32Array([0.1, 0.2]);
    expect(downsample(a, 16000, 16000)).toBe(a);
  });
});

describe("gradeWord", () => {
  it("sorts words into good, close and off", () => {
    expect(gradeWord(92, "None")).toBe("good");
    expect(gradeWord(70, "None")).toBe("close");
    expect(gradeWord(40, "None")).toBe("off");
  });

  it("counts a skipped or mispronounced word as off whatever its score", () => {
    expect(gradeWord(85, "Mispronunciation")).toBe("off");
    expect(gradeWord(0, "Omission")).toBe("off");
  });
});

describe("parseAssessment", () => {
  it("reads the REST shape, scores on the result and on each word", () => {
    const out = parseAssessment({
      RecognitionStatus: "Success",
      NBest: [{ PronScore: 81.4, Words: [{ Word: "pão", AccuracyScore: 55, ErrorType: "Mispronunciation" }, { Word: "leite", AccuracyScore: 96, ErrorType: "None" }] }],
    });
    expect(out).toEqual({
      score: 81,
      words: [
        { word: "pão", score: 55, grade: "off" },
        { word: "leite", score: 96, grade: "good" },
      ],
    });
  });

  it("also reads scores nested under PronunciationAssessment", () => {
    const out = parseAssessment({
      RecognitionStatus: "Success",
      NBest: [{ PronunciationAssessment: { PronScore: 70 }, Words: [{ Word: "mãe", PronunciationAssessment: { AccuracyScore: 72, ErrorType: "None" } }] }],
    });
    expect(out).toEqual({ score: 70, words: [{ word: "mãe", score: 72, grade: "close" }] });
  });

  it("is null when nothing was heard", () => {
    expect(parseAssessment({ RecognitionStatus: "NoMatch" })).toBeNull();
    expect(parseAssessment({ RecognitionStatus: "InitialSilenceTimeout" })).toBeNull();
    expect(parseAssessment(null)).toBeNull();
  });

  it("drops words the speaker added that were not in the phrase", () => {
    const out = parseAssessment({
      RecognitionStatus: "Success",
      NBest: [{ PronScore: 90, Words: [{ Word: "um", AccuracyScore: 0, ErrorType: "Insertion" }, { Word: "pão", AccuracyScore: 90, ErrorType: "None" }] }],
    });
    expect(out?.words.map((w) => w.word)).toEqual(["pão"]);
  });
});

describe("parsePronounceQuery", () => {
  it("takes the phrase she was asked to say", () => {
    expect(parsePronounceQuery(new URLSearchParams({ text: " Bom dia " }))).toEqual({ text: "Bom dia" });
  });

  it("refuses a missing or long phrase", () => {
    expect(() => parsePronounceQuery(new URLSearchParams())).toThrow(PronounceInputError);
    expect(() => parsePronounceQuery(new URLSearchParams({ text: "a".repeat(201) }))).toThrow(PronounceInputError);
  });
});

describe("assessPronunciation", () => {
  const wav = new ArrayBuffer(100);

  it("returns null with no key set", async () => {
    const f = vi.fn() as unknown as typeof fetch;
    expect(await assessPronunciation({ audio: wav, text: "Oi" }, { env: {}, fetch: f })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it("sends the audio to the Brazilian recognizer with the phrase to grade against", async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ RecognitionStatus: "Success", NBest: [{ PronScore: 88, Words: [{ Word: "oi", AccuracyScore: 88, ErrorType: "None" }] }] })),
    ) as unknown as typeof fetch;
    const out = await assessPronunciation({ audio: wav, text: "Oi" }, { env, fetch: f });
    expect(out?.score).toBe(88);
    const [url, init] = vi.mocked(f).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://eastus.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=pt-BR&format=detailed");
    const h = init.headers as Record<string, string>;
    expect(h["Ocp-Apim-Subscription-Key"]).toBe("k");
    expect(h["Content-Type"]).toMatch(/audio\/wav/);
    const assess = JSON.parse(Buffer.from(h["Pronunciation-Assessment"], "base64").toString("utf8"));
    expect(assess).toMatchObject({ ReferenceText: "Oi", GradingSystem: "HundredMark", Granularity: "Word" });
  });

  it("keeps accents intact in the phrase it grades against", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ RecognitionStatus: "NoMatch" }))) as unknown as typeof fetch;
    await assessPronunciation({ audio: wav, text: "Pão" }, { env, fetch: f });
    const h = (vi.mocked(f).mock.calls[0] as [string, RequestInit])[1].headers as Record<string, string>;
    expect(JSON.parse(Buffer.from(h["Pronunciation-Assessment"], "base64").toString("utf8")).ReferenceText).toBe("Pão");
  });

  it("throws on an upstream error", async () => {
    const f = vi.fn(async () => new Response("no", { status: 403 })) as unknown as typeof fetch;
    await expect(assessPronunciation({ audio: wav, text: "Oi" }, { env, fetch: f })).rejects.toThrow(/403/);
  });
});

describe("trueRate", () => {
  it("trusts the reported rate when the samples agree with it", () => expect(trueRate(48000, 47000, 1)).toBe(48000));
  it("corrects a rate the phone switched after opening the mic", () => expect(trueRate(44100, 96000, 2)).toBe(48000));
  it("trusts the reported rate for very short recordings", () => expect(trueRate(44100, 30000, 0.6)).toBe(44100));
});
