"use client";

import { useTranslations } from "next-intl";
import { UsersRound } from "lucide-react";

import { StandupFrame } from "@/components/standup/standup-frame";
import { EmptyState } from "@/components/states";
import { usePermissions } from "@/hooks";
import { Perm } from "@/types/permissions";

/**
 * The standup board as the whole of the desktop app's Standup window
 * (`desktop/src-tauri/src/standup.rs`): the same frame as the console's Standup
 * page, without the page around it. The shell destroys the window when it is
 * put away, so the board's polling stops with it.
 */
export function StandupWindow() {
  const t = useTranslations("standup");
  const { can, isLoaded } = usePermissions();
  if (!isLoaded) return null;
  if (!can(Perm.runsView)) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <EmptyState
          icon={UsersRound}
          title={t("noAccess.title")}
          description={t("noAccess.description")}
        />
      </main>
    );
  }
  return <StandupFrame run={null} title={t("frame")} className="block h-dvh w-full border-0" />;
}
