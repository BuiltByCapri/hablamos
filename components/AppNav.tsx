"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "../app/actions";

// The pages that sit under Practice, and under Tutor, in the bar.
const PRACTICE = ["/flashcards", "/quiz", "/lessons"];
const TUTOR = ["/learn", "/practice"];

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
const isCurrent = (path: string, href: string) =>
  href === "/"
    ? path === "/"
    : href === "/flashcards"
      ? PRACTICE.some((p) => under(path, p))
      : href === "/learn"
        ? TUTOR.some((p) => under(path, p))
        : under(path, href);

/** The bar on every signed-in page: the wordmark, then Letters, Practice, Add, Tutor and Notes, and Students for a tutor. */
export function AppNav({ tutor }: { tutor: boolean }) {
  const path = usePathname();
  const links: [string, string][] = [
    ["/", "Letters"],
    ["/flashcards", "Practice"],
    ["/add", "Add"],
    ["/learn", "Tutor"],
    ["/notes", "Notes"],
  ];
  if (tutor) links.push(["/tutor", "Students"]);
  return (
    <header className="bar">
      <Link href="/" className="brand">
        Hablamos
      </Link>
      <nav className="nav" aria-label="Main">
        {links.map(([href, label]) => (
          <Link key={href} href={href} aria-current={isCurrent(path, href) ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

/** The quieter links at the foot of each signed-in page: how it works, grammar and reference, settings, signing out. */
export function AppFoot() {
  const path = usePathname();
  const links: [string, string][] = [
    ["/how", "How it works"],
    ["/reference", "Grammar & reference"],
    ["/settings", "Settings"],
  ];
  return (
    <nav className="foot" aria-label="More">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={isCurrent(path, href) ? "page" : undefined}>
          {label}
        </Link>
      ))}
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </nav>
  );
}
