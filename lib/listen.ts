// Making sense of what the browser's speech recognition heard.

type Heard = { transcript: string; isFinal: boolean };

/**
 * Everything heard so far as one line. Chrome on Android repeats what came
 * before inside each new result, so a piece that starts with the text already
 * kept replaces it instead of being added again.
 */
export function joinHeard(results: Heard[]): string {
  let out = "";
  for (const r of results) {
    const piece = r.transcript.trim().replace(/\s+/g, " ");
    if (!piece) continue;
    out = out && piece.toLowerCase().startsWith(out.toLowerCase()) ? piece : out ? `${out} ${piece}` : piece;
  }
  return out;
}

const DIGITS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
// How people say it, next to how it is written.
const SPOKEN: Record<string, string> = { to: "estou", ta: "esta", tava: "estava", pra: "para", pro: "para", ce: "voce", vc: "voce", uma: "um", duas: "dois" };

const plain = (w: string): string => {
  const n = /^\d+$/.test(w) ? DIGITS[Number(w)] : undefined;
  const s = (n ?? w)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "");
  return SPOKEN[s] ?? s;
};
/** "por que" counts as one word, since it sounds just like "porque". */
const wordsOf = (text: string) => {
  const out: string[] = [];
  for (const w of text.split(/\s+/).filter((x) => plain(x))) {
    if (plain(w) === "que" && out.length && out[out.length - 1].toLowerCase() === "por") out[out.length - 1] += ` ${w}`;
    else out.push(w);
  }
  return out;
};

export type SaidWord = { w: string; ok: boolean };

/**
 * A line of the dialog against what was heard or typed: which of its words
 * came through, in order. Accents, capitals and punctuation don't count, since
 * a microphone cannot hear them.
 */
export function compareLine(target: string, heard: string): { words: SaidWord[]; share: number; good: boolean } {
  const a = wordsOf(target);
  const b = wordsOf(heard).map(plain);
  const pa = a.map(plain);
  const len = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) len[i][j] = pa[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const words = a.map((w) => ({ w, ok: false }));
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (pa[i] === b[j]) {
      words[i].ok = true;
      i++;
      j++;
    } else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  const share = a.length ? words.filter((w) => w.ok).length / a.length : 0;
  return { words, share, good: share >= 0.8 };
}
