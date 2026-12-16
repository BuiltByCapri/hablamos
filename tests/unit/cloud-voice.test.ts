import { describe, expect, it, vi } from "vitest";
import { cloudVoiceFor, parseVoiceRequest, ssmlFor, synthesize, VoiceInputError } from "../../lib/cloud-voice";

const env = { AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "eastus" };

describe("cloudVoiceFor", () => {
  it("gives Brazilian Portuguese and US English a natural voice", () => {
    expect(cloudVoiceFor("pt-BR")).toBe("pt-BR-FranciscaNeural");
    expect(cloudVoiceFor("en-US")).toBe("en-US-AvaNeural");
  });

  it("leaves Spanish on the device voice the student chose", () => {
    expect(cloudVoiceFor("es-MX")).toBeNull();
    expect(cloudVoiceFor("es-ES")).toBeNull();
  });
});

describe("ssmlFor", () => {
  it("escapes what would break the XML", () => {
    const s = ssmlFor("Tom & <Jerry> \"oi\" 'tchau'", "pt-BR", 1);
    expect(s).toContain("Tom &amp; &lt;Jerry&gt; &quot;oi&quot; &apos;tchau&apos;");
    expect(s).not.toContain("<Jerry>");
  });

  it("names the language and the voice", () => {
    const s = ssmlFor("Oi", "pt-BR", 1);
    expect(s).toContain("xml:lang='pt-BR'");
    expect(s).toContain("name='pt-BR-FranciscaNeural'");
  });

  it("turns the browser's rate into a percentage", () => {
    expect(ssmlFor("Oi", "pt-BR", 0.85)).toContain("rate='-15%'");
    expect(ssmlFor("Oi", "pt-BR", 0.6)).toContain("rate='-40%'");
    expect(ssmlFor("Oi", "pt-BR", 1)).toContain("rate='+0%'");
  });
});

describe("parseVoiceRequest", () => {
  it("accepts text, a supported language and a rate", () => {
    expect(parseVoiceRequest({ text: " Oi, tudo bem? ", lang: "pt-BR", rate: 0.85 })).toEqual({ text: "Oi, tudo bem?", lang: "pt-BR", rate: 0.85 });
  });

  it("defaults the rate to 1 and clamps it to what is sensible", () => {
    expect(parseVoiceRequest({ text: "Oi", lang: "pt-BR" }).rate).toBe(1);
    expect(parseVoiceRequest({ text: "Oi", lang: "pt-BR", rate: 0.1 }).rate).toBe(0.5);
    expect(parseVoiceRequest({ text: "Oi", lang: "pt-BR", rate: 9 }).rate).toBe(1.5);
  });

  it("refuses empty or long text, unknown languages and junk", () => {
    expect(() => parseVoiceRequest({ text: "  ", lang: "pt-BR" })).toThrow(VoiceInputError);
    expect(() => parseVoiceRequest({ text: "a".repeat(501), lang: "pt-BR" })).toThrow(VoiceInputError);
    expect(() => parseVoiceRequest({ text: "Hola", lang: "es-MX" })).toThrow(VoiceInputError);
    expect(() => parseVoiceRequest(null)).toThrow(VoiceInputError);
    expect(() => parseVoiceRequest({ text: 5, lang: "pt-BR" })).toThrow(VoiceInputError);
  });
});

describe("synthesize", () => {
  it("returns null when no key is set, so the browser voice takes over", async () => {
    const f = vi.fn() as unknown as typeof fetch;
    expect(await synthesize({ text: "Oi", lang: "pt-BR", rate: 1 }, { env: {}, fetch: f })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });

  it("asks the region's endpoint for mp3 with the key", async () => {
    const f = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })) as unknown as typeof fetch;
    const out = await synthesize({ text: "Oi", lang: "pt-BR", rate: 1 }, { env, fetch: f });
    expect(out && new Uint8Array(out)).toEqual(new Uint8Array([1, 2, 3]));
    const [url, init] = vi.mocked(f).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://eastus.tts.speech.microsoft.com/cognitiveservices/v1");
    const h = init.headers as Record<string, string>;
    expect(h["Ocp-Apim-Subscription-Key"]).toBe("k");
    expect(h["Content-Type"]).toBe("application/ssml+xml");
    expect(h["X-Microsoft-OutputFormat"]).toMatch(/mp3/);
    expect(init.body).toContain("Oi");
  });

  it("throws on an upstream error so the route can report it", async () => {
    const f = vi.fn(async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    await expect(synthesize({ text: "Oi", lang: "pt-BR", rate: 1 }, { env, fetch: f })).rejects.toThrow(/401/);
  });

  it("refuses a region that is not a plain name", async () => {
    const f = vi.fn() as unknown as typeof fetch;
    await expect(
      synthesize({ text: "Oi", lang: "pt-BR", rate: 1 }, { env: { ...env, AZURE_SPEECH_REGION: "evil.com/x" }, fetch: f }),
    ).rejects.toThrow(/region/);
    expect(f).not.toHaveBeenCalled();
  });
});

import { cloudLangFor } from "../../lib/cloud-voice";

describe("cloudLangFor", () => {
  it("sends Portuguese lessons and their English to the cloud voice", () => {
    expect(cloudLangFor("learning", "pt-BR")).toBe("pt-BR");
    expect(cloudLangFor("en", "pt-BR")).toBe("en-US");
  });

  it("keeps Spanish students entirely on their device voices", () => {
    expect(cloudLangFor("learning", "es-MX")).toBeNull();
    expect(cloudLangFor("en", "es-MX")).toBeNull();
  });
});

import { chargeVoice, VoiceCapError } from "../../lib/cloud-voice";

describe("chargeVoice", () => {
  const counter = (start = 0) => {
    let n = start;
    return vi.fn(async (_u: string, _d: string, c: number) => (n += c));
  };

  it("counts the sentence against today's total", async () => {
    const add = counter();
    await chargeVoice("u1", 40, { add, env: {} });
    expect(add).toHaveBeenCalledWith("u1", new Date().toISOString().slice(0, 10), 40);
  });

  it("refuses once the day's characters pass the cap", async () => {
    const add = counter(19_990);
    await expect(chargeVoice("u1", 40, { add, env: {} })).rejects.toBeInstanceOf(VoiceCapError);
  });

  it("takes the cap from VOICE_DAILY_CHARS when set", async () => {
    await expect(chargeVoice("u1", 40, { add: counter(0), env: { VOICE_DAILY_CHARS: "30" } })).rejects.toBeInstanceOf(VoiceCapError);
    await expect(chargeVoice("u1", 40, { add: counter(0), env: { VOICE_DAILY_CHARS: "junk" } })).resolves.toBeUndefined();
  });
});
