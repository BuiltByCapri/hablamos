import { Say } from "./Say";

/** hablo as "habl" in ink and "o" in red pen. */
export function Ending({ word, infinitive }: { word: string; infinitive: string }) {
  const stem = infinitive.slice(0, -2);
  const ending = word.startsWith(stem) ? word.slice(stem.length) : word;
  return (
    <Say text={word} className="ending-word">
      {word.startsWith(stem) && <span className="stem">{stem}</span>}
      <span className="end">{ending}</span>
    </Say>
  );
}
