import Link from "next/link";

type Tab = "lessons" | "talk";

/** The choice at the top of Tutor: lessons that teach, or just talking. */
export function TutorTabs({ current }: { current: Tab }) {
  const tab = (key: Tab, href: string, label: string) => (
    <li>
      {current === key ? <span aria-current="page">{label}</span> : <Link href={href}>{label}</Link>}
    </li>
  );
  return (
    <nav className="tabs" aria-label="Tutor">
      <ul>
        {tab("lessons", "/learn", "Lessons")}
        {tab("talk", "/practice", "Just talk")}
      </ul>
    </nav>
  );
}
