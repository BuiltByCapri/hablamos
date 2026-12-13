import { CREDIT } from "../lib/portuguese/lessons";

/** The attribution the recordings' license asks for. */
export function Credit() {
  return (
    <p className="credit">
      Recordings and dialogs: <a href={CREDIT.url}>{CREDIT.title}</a>. {CREDIT.by}. <a href={CREDIT.licenseUrl}>{CREDIT.license}</a>.{" "}
      {CREDIT.changes}
    </p>
  );
}
