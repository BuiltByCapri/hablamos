import Link from "next/link";
import type { Lang } from "../lib/language";

type Tab = "cards" | "quiz" | "lessons";

/** The choice at the top of Practice: Cards, Quiz, and Listening where there are lessons to listen to. */
export function PracticeTabs({ current, lang }: { current: Tab; lang: Lang }) {
  const tab = (key: Tab, href: string, label: string) => (
    <li>
      {current === key ? (
        <span aria-current="page">{label}</span>
      ) : (
        <Link href={href}>{label}</Link>
      )}
    </li>
  );
  return (
    <nav className="tabs" aria-label="Practice">
      <ul>
        {tab("cards", "/flashcards", "Cards")}
        {tab("quiz", "/quiz", "Quiz")}
        {lang === "pt" && tab("lessons", "/lessons", "Listening")}
      </ul>
    </nav>
  );
}
