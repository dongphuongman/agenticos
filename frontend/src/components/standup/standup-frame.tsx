"use client";

import { useLocale } from "next-intl";

import { useOrgStore } from "@/stores";

/**
 * Where the vendored standup UI under `/standup-ui` is served, framed same-origin
 * so its `/standup-api` calls carry the signed-in caller's cookies. `run` opens
 * the board on that run. The frame cannot reach the org store, so the active
 * organization travels as `org=` and the page sends it as `X-Organization-Id`.
 */
export function standupFrameSrc(locale: string, run: string | null, org: string | null): string {
  const params = new URLSearchParams({ embed: "1", lang: locale });
  if (run) params.set("id", run);
  if (org) params.set("org", org);
  return `/standup-ui/index.html?${params.toString()}`;
}

/** The standup board, in the console's Standup page and in the desktop app's Standup window. */
export function StandupFrame({
  run,
  title,
  className,
}: {
  run: string | null;
  title: string;
  className?: string;
}) {
  const locale = useLocale();
  const activeOrgId = useOrgStore((state) => state.activeOrgId);
  return (
    <iframe src={standupFrameSrc(locale, run, activeOrgId)} title={title} className={className} />
  );
}
