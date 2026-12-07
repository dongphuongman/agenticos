"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { UsersRound } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/states";
import { usePermissions } from "@/hooks";
import { useOrgStore } from "@/stores";
import { Perm } from "@/types/permissions";

/**
 * The standup board: the vendored static UI under `/standup-ui`, framed same-origin
 * so its `/standup-api` calls carry the signed-in caller's cookies. `?run=` opens
 * the board on that run. The frame cannot reach the org store, so the active
 * organization travels as `org=` and the page sends it as `X-Organization-Id`.
 */
function standupFrameSrc(locale: string, run: string | null, org: string | null): string {
  const params = new URLSearchParams({ embed: "1", lang: locale });
  if (run) params.set("id", run);
  if (org) params.set("org", org);
  return `/standup-ui/index.html?${params.toString()}`;
}

export default function StandupPage() {
  const t = useTranslations("standup");
  const locale = useLocale();
  const run = useSearchParams().get("run");
  const activeOrgId = useOrgStore((state) => state.activeOrgId);
  const { can } = usePermissions();

  return (
    <div className="flex w-full flex-1 flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      {!can(Perm.runsView) ? (
        <EmptyState
          icon={UsersRound}
          title={t("noAccess.title")}
          description={t("noAccess.description")}
        />
      ) : (
        <div
          data-tour="standup-board"
          className="min-h-[480px] flex-1 overflow-hidden rounded-lg border"
        >
          <iframe
            src={standupFrameSrc(locale, run, activeOrgId)}
            title={t("frame")}
            className="block h-full min-h-[480px] w-full border-0"
          />
        </div>
      )}
    </div>
  );
}
