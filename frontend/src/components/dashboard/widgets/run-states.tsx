"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { CircleCheck } from "lucide-react";

import { STATE_DOT } from "@/components/office/state-dot";
import { useOffice } from "@/hooks";
import { ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { WidgetFrame } from "../widget-frame";
import { WidgetEmptyBody, WidgetErrorBody, WidgetSkeleton } from "../widget-states";
import type { DashboardWidgetProps } from "./types";

const COUNTS = ["working", "waiting", "stuck", "failed"] as const;

/**
 * The office in four numbers - working, waiting on a person, stuck, failed
 * today - and the three runs most in need of somebody. Read from the same
 * hook as the office, so the two never disagree.
 */
export function RunStatesWidget({ title, hint, seeAll, options }: DashboardWidgetProps) {
  const t = useTranslations("dashboard.widgets.run-states");
  const tOffice = useTranslations("office");
  const { reading, isLoading, error, refetch } = useOffice();

  return (
    <WidgetFrame title={title} hint={hint} seeAll={seeAll} options={options}>
      {isLoading ? (
        <WidgetSkeleton />
      ) : error ? (
        <WidgetErrorBody onRetry={refetch} />
      ) : (
        <div className="flex h-full flex-col gap-3">
          <dl className="grid grid-cols-4 gap-2">
            {COUNTS.map((key) => (
              <div key={key}>
                <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
                  <span className={cn("size-2 rounded-full", STATE_DOT[key])} aria-hidden />
                  {tOffice(`counts.${key}`)}
                </dt>
                <dd className="text-lg font-semibold tabular-nums">{reading.counts[key]}</dd>
              </div>
            ))}
          </dl>
          {reading.attention.length === 0 ? (
            <WidgetEmptyBody
              icon={CircleCheck}
              title={t("empty.title")}
              description={t("empty.description")}
            />
          ) : (
            <ul className="space-y-1.5">
              {reading.attention.slice(0, 3).map(({ run, agentName, state }) => (
                <li key={run.id}>
                  <Link
                    href={`${ROUTES.RUNS}?run=${run.id}`}
                    className="hover:bg-muted/60 flex items-center gap-2 rounded-md px-1.5 py-1 text-sm"
                  >
                    <span className={cn("size-2 rounded-full", STATE_DOT[state])} aria-hidden />
                    <span className="min-w-0 flex-1 truncate">
                      {agentName || tOffice("someAgent")}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {tOffice(`states.${state}`)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </WidgetFrame>
  );
}
