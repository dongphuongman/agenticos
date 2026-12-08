"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { UsersRound } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/states";
import { usePermissions } from "@/hooks";
import { StandupFrame } from "@/components/standup/standup-frame";
import { Perm } from "@/types/permissions";

/**
 * The standup board (`StandupFrame`). `?run=` opens the board on that run. The
 * desktop app shows the same board in a window of its own, `/desktop/standup`.
 */
export default function StandupPage() {
  const t = useTranslations("standup");
  const run = useSearchParams().get("run");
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
          <StandupFrame
            run={run}
            title={t("frame")}
            className="block h-full min-h-[480px] w-full border-0"
          />
        </div>
      )}
    </div>
  );
}
