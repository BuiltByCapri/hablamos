"use server";

// Server actions for sign-in, profiles, tutor links and account deletion.
// The typed actions throw on failure. The *Form variants are what the plain
// HTML forms post to: they turn a failure into ?error= on the page.
import { redirect } from "next/navigation";
import { getAdminClient } from "../lib/supabase/admin";
import { getAppUrl, getServerClient, requireUser } from "../lib/supabase/server";
import { safeNext } from "../lib/auth-callback";
import { withParam } from "../lib/same-path";
import {
  acceptInviteWith,
  deleteAccountWith,
  inviteStudentWith,
  unlinkWith,
  updateSharedSettingWith,
  type LinkContext,
  type SharedField,
} from "../lib/links";
import { isLang, LANGUAGES, type Lang } from "../lib/language";
import { addItemWith, type NewItem } from "../lib/publish";
import { lessonByNumber, lessonSet } from "../lib/portuguese/lessons";
import { starterSets } from "../lib/portuguese/sets";
import { addSetsWith, callSet } from "../lib/sets";
import { courseSet, finishInput, readProgress, reviewFor } from "../lib/course";
import { SCENES } from "../lib/scenes";
import type { Correction } from "../lib/talk";
import {
  mergeTopicsWith,
  removeItemWith,
  renameTopicWith,
  restoreItemWith,
  undoMergeWith,
  updateItemWith,
  updateLessonDateWith,
} from "../lib/material";

async function context(): Promise<LinkContext> {
  return { db: getServerClient(), admin: getAdminClient(), appUrl: await getAppUrl() };
}

/** Redirects to `path` on this site (home if it isn't one) with a message. */
function back(path: string, key: "error" | "notice", message: string): never {
  redirect(withParam(path, key, message));
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

// ---------------------------------------------------------------- the interface

export async function inviteStudent(email: string): Promise<void> {
  await inviteStudentWith(await context(), email);
}

export async function acceptInvite(token: string, language: Lang): Promise<void> {
  await acceptInviteWith(await context(), token, language);
}

export async function unlink(linkId: string): Promise<void> {
  await unlinkWith(await context(), linkId);
}

export async function deleteAccount(): Promise<void> {
  await deleteAccountWith(await context());
}

export async function updateSharedSetting(studentId: string, field: SharedField, value: string): Promise<void> {
  await updateSharedSettingWith(await context(), studentId, field, value);
}

/** Adds one item to the caller's own material. Throws on failure. */
export async function addItem(item: NewItem, language?: Lang): Promise<void> {
  await addItemWith({ db: getServerClient() }, item, language);
}

// ---------------------------------------------------------------- sign-in

export async function sendSignInLink(form: FormData): Promise<void> {
  const email = text(form, "email").toLowerCase();
  const next = safeNext(text(form, "next"));
  const signInPage = (params: Record<string, string>) => {
    const query = new URLSearchParams(params);
    if (next !== "/") query.set("next", next);
    return `/sign-in?${query}`;
  };
  if (!email) redirect(signInPage({ error: "Enter your email address." }));

  const callback = new URL("/auth/callback", await getAppUrl());
  if (next !== "/") callback.searchParams.set("next", next);
  const { error } = await getServerClient().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: callback.toString(), shouldCreateUser: true },
  });
  if (error) redirect(signInPage({ error: error.message }));
  redirect(signInPage({ sent: email }));
}

export async function signOut(): Promise<void> {
  await getServerClient().auth.signOut();
  redirect("/sign-in");
}

// ---------------------------------------------------------------- forms

export async function saveProfileForm(form: FormData): Promise<void> {
  const { user } = await requireUser();
  const { error } = await getServerClient()
    .from("profiles")
    .update({ display_name: text(form, "display_name") || null, is_tutor: form.get("is_tutor") === "on" })
    .eq("id", user.id);
  if (error) back("/settings", "error", error.message);
  back("/settings", "notice", "Saved.");
}

/**
 * Switches what the student is studying. Everything stays; each language shows
 * its own material. The first switch to Portuguese brings its starter sets,
 * and if they can't be added nothing changes.
 */
export async function setLanguageForm(form: FormData): Promise<void> {
  const { user } = await requireUser("/settings");
  const lang = text(form, "language");
  if (!isLang(lang)) back("/settings", "error", "Pick a language.");
  const db = getServerClient();
  try {
    if (lang === "pt") {
      const sets = starterSets();
      const { count, error } = await db
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id)
        .in("import_key", sets.map((s) => `pt:${s.key}`));
      if (error) throw new Error(error.message);
      if ((count ?? 0) < sets.length) await addSetsWith({ db }, "pt", sets);
    }
    const { error } = await db.from("profiles").update({ language: lang }).eq("id", user.id);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("language switch failed", e);
    back("/settings", "error", "Couldn't switch just now. Try again.");
  }
  back("/", "notice", `You're studying ${LANGUAGES[lang].fullName}.`);
}

/** Adds a listening lesson's words to her cards. */
export async function addLessonWordsForm(n: number): Promise<void> {
  const path = `/lessons/${n}`;
  await requireUser(path);
  const lesson = lessonByNumber(n);
  if (!lesson) redirect("/lessons");
  try {
    await addSetsWith({ db: getServerClient() }, "pt", [lessonSet(lesson)]);
  } catch (e) {
    console.error("lesson words failed", e);
    back(path, "error", "Couldn't add those. Try again.");
  }
  back(path, "notice", "Added to your cards.");
}

/** Keeps corrections from a call as cards. Says whether it worked, since the call page stays up. */
export async function keepCorrections(
  language: Lang,
  callId: string,
  scene: string,
  kept: Pick<Correction, "better" | "betterEn">[],
): Promise<{ ok: boolean }> {
  await requireUser("/practice");
  const label = SCENES.find((s) => s.id === scene)?.label;
  const set = label && isLang(language) ? callSet(callId, label, kept) : null;
  if (!set) return { ok: false };
  try {
    await addSetsWith({ db: getServerClient() }, language, [set]);
    return { ok: true };
  } catch (e) {
    console.error("keeping corrections failed", e);
    return { ok: false };
  }
}

/**
 * Records a finished tutor lesson and puts its phrases in her cards. The missed
 * phrases are checked against the lesson and its review, so the browser can't
 * file anything else. Cards that fail to save don't undo the progress.
 */
export async function finishCourseLesson(n: number, missed: string[]): Promise<{ ok: boolean; added: number; missed: string[]; cardsFailed?: boolean }> {
  const { user } = await requireUser(`/learn/${n}`);
  const db = getServerClient();
  try {
    const input = finishInput(n, missed, reviewFor(await readProgress(db, user.id), n));
    if (!input) return { ok: false, added: 0, missed: [] };
    const { error } = await db.rpc("finish_course_lesson", { p_language: "pt", p_lesson: input.lesson.n, p_missed: input.missed });
    if (error) throw new Error(error.message);
    let added = 0;
    try {
      const { data: items, error: itemsError } = await db
        .from("items")
        .select("text")
        .eq("student_id", user.id)
        .eq("language", "pt")
        .is("deleted_at", null);
      if (itemsError) throw new Error(itemsError.message);
      const set = courseSet(input.lesson, (items ?? []).map((i) => i.text));
      if (set) added = await addSetsWith({ db }, "pt", [set]);
    } catch (e) {
      console.error("course cards failed", e);
      return { ok: true, added: 0, missed: input.missed, cardsFailed: true };
    }
    return { ok: true, added, missed: input.missed };
  } catch (e) {
    console.error("finishing a course lesson failed", e);
    return { ok: false, added: 0, missed: [] };
  }
}

export async function sharedSettingForm(studentId: string, field: SharedField, returnTo: string, form: FormData) {
  try {
    await updateSharedSetting(studentId, field, text(form, "value"));
  } catch (e) {
    back(returnTo, "error", (e as Error).message);
  }
  back(returnTo, "notice", field === "level" ? "Level saved." : "Focus saved.");
}

export async function addItemForm(form: FormData): Promise<void> {
  const topicId = text(form, "topic");
  const kind = text(form, "kind");
  // What the page was in, so a page left open across a switch still files the word where it belongs.
  const language = text(form, "language");
  const item = {
      kind: kind as NewItem["kind"],
      text: text(form, "text"),
      meaning: text(form, "meaning"),
      example: text(form, "example") || null,
      explanation: text(form, "explanation") || null,
      ...(topicId && topicId !== "__new" ? { topicId } : { newTopicName: text(form, "new_topic") }),
  };
  try {
    await addItem(item, isLang(language) ? language : undefined);
  } catch (e) {
    back("/add", "error", e instanceof Error && e.name === "PublishInputError" ? e.message : "Couldn't add that. Try again.");
  }
  back("/add", "notice", "Added.");
}

export async function inviteStudentForm(form: FormData): Promise<void> {
  const email = text(form, "email");
  try {
    await inviteStudent(email);
  } catch (e) {
    back("/tutor", "error", (e as Error).message);
  }
  back("/tutor", "notice", `Invite sent to ${email.toLowerCase()}.`);
}

export async function acceptInviteForm(token: string, form: FormData): Promise<void> {
  const page = `/invite/${encodeURIComponent(token)}`;
  const language = text(form, "language");
  if (!isLang(language)) back(page, "error", "Pick what they teach you.");
  try {
    await acceptInvite(token, language);
  } catch (e) {
    back(page, "error", (e as Error).message);
  }
  back("/settings", "notice", "You're linked with your tutor.");
}

export async function unlinkForm(linkId: string, returnTo: string): Promise<void> {
  try {
    await unlink(linkId);
  } catch (e) {
    back(returnTo, "error", (e as Error).message);
  }
  back(returnTo, "notice", "Unlinked.");
}

export async function deleteAccountForm(form: FormData): Promise<void> {
  if (text(form, "confirm") !== "DELETE") {
    back("/settings", "error", "Type DELETE to confirm deleting your account.");
  }
  try {
    await deleteAccount();
  } catch (e) {
    back("/settings", "error", (e as Error).message);
  }
  back("/sign-in", "notice", "Your account and all your data are deleted.");
}

// ---------------------------------------------------------------- material

/** Renames a topic. Throws on failure. */
export async function renameTopic(id: string, name: string): Promise<void> {
  await renameTopicWith({ db: getServerClient() }, id, name);
}

/** Moves every item of `fromId` into `intoId` and keeps `fromId`, marked merged. */
export async function mergeTopics(fromId: string, intoId: string): Promise<void> {
  await mergeTopicsWith({ db: getServerClient() }, fromId, intoId);
}

export async function undoMerge(changeId: string): Promise<void> {
  await undoMergeWith({ db: getServerClient() }, changeId);
}

export async function updateItem(id: string, patch: Parameters<typeof updateItemWith>[2]): Promise<void> {
  await updateItemWith({ db: getServerClient() }, id, patch);
}

export async function removeItem(id: string): Promise<void> {
  await removeItemWith({ db: getServerClient() }, id);
}

export async function restoreItem(changeId: string): Promise<void> {
  await restoreItemWith({ db: getServerClient() }, changeId);
}

export async function updateLessonDate(lessonId: string, date: string): Promise<void> {
  await updateLessonDateWith({ db: getServerClient() }, lessonId, date);
}

/** Runs a material change and returns to `returnTo` with a notice, or with the reason it failed. */
async function material(returnTo: string, done: string, run: () => Promise<void>): Promise<never> {
  try {
    await run();
  } catch (e) {
    back(returnTo, "error", e instanceof Error && e.name === "MaterialInputError" ? e.message : "Couldn't save that. Try again.");
  }
  back(returnTo, "notice", done);
}

export async function renameTopicForm(id: string, returnTo: string, form: FormData) {
  await material(returnTo, "Renamed.", () => renameTopic(id, text(form, "name")));
}

export async function mergeTopicsForm(fromId: string, returnTo: string, form: FormData) {
  const into = text(form, "into");
  if (!into) back(returnTo, "error", "Pick a topic to merge into.");
  // The merged topic's page now only points at the target, so land on that.
  await material(`/topics/${into}`, "Merged. You can undo it from the old topic's page.", () => mergeTopics(fromId, into));
}

export async function undoMergeForm(changeId: string, returnTo: string) {
  await material(returnTo, "Merge undone.", () => undoMerge(changeId));
}

export async function updateItemForm(id: string, returnTo: string, form: FormData) {
  const topicId = text(form, "topic");
  await material(returnTo, "Saved.", () =>
    updateItem(id, {
      text: text(form, "text"),
      meaning: text(form, "meaning"),
      example: text(form, "example") || null,
      explanation: text(form, "explanation") || null,
      ...(topicId ? { topicId } : {}),
    }),
  );
}

export async function removeItemForm(id: string, returnTo: string) {
  await material(returnTo, "Removed. It stays in the history, so you can restore it.", () => removeItem(id));
}

export async function restoreItemForm(changeId: string, returnTo: string) {
  await material(returnTo, "Restored.", () => restoreItem(changeId));
}

export async function lessonDateForm(lessonId: string, returnTo: string, form: FormData) {
  await material(returnTo, "Date saved.", () => updateLessonDate(lessonId, text(form, "date")));
}

// ---------------------------------------------------------------- notes
// Plain text entries, the student's alone. Row level security gives a tutor
// nothing here, and nothing a tutor sees links to it.

export async function addNoteForm(form: FormData): Promise<void> {
  const { user } = await requireUser("/notes");
  const body = text(form, "body");
  if (!body) back("/notes", "error", "Write something first.");
  const { error } = await getServerClient().from("notes").insert({ student_id: user.id, body });
  if (error) back("/notes", "error", "Couldn't save that. Try again.");
  back("/notes", "notice", "Saved.");
}

export async function saveNoteForm(id: string, form: FormData): Promise<void> {
  const { user } = await requireUser("/notes");
  const body = text(form, "body");
  if (!body) back("/notes", "error", "A note can't be empty. Delete it instead.");
  const { error } = await getServerClient()
    .from("notes")
    .update({ body, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("student_id", user.id);
  if (error) back("/notes", "error", "Couldn't save that. Try again.");
  back("/notes", "notice", "Saved.");
}

export async function deleteNoteForm(id: string): Promise<void> {
  const { user } = await requireUser("/notes");
  const { error } = await getServerClient().from("notes").delete().eq("id", id).eq("student_id", user.id);
  if (error) back("/notes", "error", "Couldn't delete that. Try again.");
  back("/notes", "notice", "Deleted.");
}
