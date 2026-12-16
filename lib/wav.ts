// Microphone audio as a WAV file, which is what Microsoft's pronunciation
// checker takes. Phones record in formats it refuses, so the page records raw
// samples and writes the file itself.

/** Averages samples down to a lower rate. Returns the input as is when the rates match. */
export function downsample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

/** 16-bit mono PCM WAV of the samples, which run from -1 to 1. */
export function encodeWav(samples: Float32Array, rate: number): ArrayBuffer {
  const b = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  b.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, rate, true);
  b.setUint32(28, rate * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  str(36, "data");
  b.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    b.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return b.buffer;
}

const RATES = [8000, 11025, 16000, 22050, 24000, 32000, 44100, 48000];
/**
 * The rate the samples really came at. iPhones can switch the microphone's
 * rate once it opens while still reporting the old one, so the reported rate
 * is checked against how many samples arrived in the time it took.
 */
export function trueRate(reported: number, count: number, seconds: number): number {
  if (seconds < 1) return reported;
  const measured = count / seconds;
  // 44.1 and 48 kHz are only 9% apart, so the reported rate gets a narrow margin.
  if (Math.abs(measured - reported) / reported < 0.04) return reported;
  return RATES.reduce((best, r) => (Math.abs(r - measured) < Math.abs(best - measured) ? r : best));
}
