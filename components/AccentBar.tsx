"use client";

import type { RefObject } from "react";
import { LANGUAGES, type Lang } from "../lib/language";

/**
 * The accented letters under a typing input, for a phone without that
 * keyboard. Each inserts at the cursor and keeps the keyboard up.
 */
export function AccentBar({
  inputRef,
  value,
  onChange,
  disabled,
  lang = "es",
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  lang?: Lang;
}) {
  function insert(letter: string) {
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + letter + value.slice(end));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + 1, start + 1);
    });
  }
  return (
    <div className={`accents accents-${lang}`} role="group" aria-label="Accented letters">
      {LANGUAGES[lang].letters.map((l) => (
        <button
          key={l}
          type="button"
          lang={lang}
          disabled={disabled}
          // Keep focus (and the phone keyboard) on the input.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => insert(l)}
          aria-label={`Type ${l}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
