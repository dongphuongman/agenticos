import { locales } from "@/lib/locales";
import type { DesktopNotificationPreferences } from "@/stores/desktop-preferences-store";

export function notificationConversation(path: string | null): string | null {
  if (!path) return null;
  try {
    const url = new URL(path, "https://console.invalid");
    return url.pathname.endsWith("/chat") ? url.searchParams.get("id") : null;
  } catch {
    return null;
  }
}
/**
 * Whether the console page at `current` (a path with its query, locale prefix
 * and all) already shows what `path` points to: the same page, with every
 * parameter `path` names. `/runs?tab=approvals` is shown by
 * `/vi/runs?tab=approvals&agent=x`, not by `/runs?tab=history`.
 */
export function showsPath(current: string | null, path: string | null): boolean {
  if (!current || !path) return false;
  let here: URL;
  let there: URL;
  try {
    here = new URL(current, "https://console.invalid");
    there = new URL(path, "https://console.invalid");
  } catch {
    return false;
  }
  const page = there.pathname.replace(/\/$/, "");
  const shown = here.pathname.replace(/\/$/, "");
  const prefix = shown.split("/")[1]?.toLowerCase() ?? "";
  const unprefixed = (locales as readonly string[]).includes(prefix)
    ? shown.slice(prefix.length + 1)
    : shown;
  if (unprefixed !== page) return false;
  return [...there.searchParams].every(([key, value]) =>
    here.searchParams.getAll(key).includes(value),
  );
}
export function shouldNotify({
  event,
  path,
  preferences,
  activeConversation,
  activePage = null,
  focused,
}: {
  event: string;
  path: string | null;
  preferences: DesktopNotificationPreferences;
  activeConversation: string | null;
  /** The page the focused console window shows, when it is the console that has focus. */
  activePage?: string | null;
  focused: boolean;
}): boolean {
  const category =
    event === "run_completed"
      ? "completed"
      : event === "run_failed"
        ? "failed"
        : event === "approval_requested"
          ? "approvals"
          : event === "background_task_paused"
            ? "questions"
            : "other";
  if (!preferences[category]) return false;
  const conversation = notificationConversation(path);
  if (conversation && preferences.muted_conversations.includes(conversation)) return false;
  if (focused && showsPath(activePage, path)) return false;
  return !(focused && conversation !== null && conversation === activeConversation);
}
