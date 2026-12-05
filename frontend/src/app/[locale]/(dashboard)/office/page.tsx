"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Building2 } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { OfficePanel } from "@/components/office/office-panel";
import { OfficeScene } from "@/components/office/office-scene";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useOffice, usePermissions } from "@/hooks";
import { Perm } from "@/types/permissions";

export default function OfficePage() {
  const t = useTranslations("office");
  const { can } = usePermissions();
  const { reading, isLoading, error, refetch } = useOffice();
  const [selected, setSelected] = useState<string | null>(null);
  const pick = (id: string) => setSelected((current) => (current === id ? null : id));

  return (
    <div className="flex w-full flex-1 flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      {!can(Perm.runsView) ? (
        <EmptyState
          icon={Building2}
          title={t("noAccess.title")}
          description={t("noAccess.description")}
        />
      ) : error ? (
        <ErrorState cta={{ label: t("retry"), onClick: refetch }} />
      ) : isLoading ? (
        <LoadingState variant="pending" />
      ) : (
        <div
          data-tour="office-floor"
          className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]"
        >
          <div className="h-[62svh] min-h-[380px] lg:h-[min(76svh,820px)]">
            <OfficeScene desks={reading.desks} selected={selected} onSelect={pick} />
          </div>
          <OfficePanel reading={reading} selected={selected} onSelect={pick} />
        </div>
      )}
    </div>
  );
}
