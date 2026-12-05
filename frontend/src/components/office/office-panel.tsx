"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { ROUTES } from "@/lib/constants";
import type { AgentState, OfficeReading } from "@/lib/office/office-state";
import { cn, timeAgo } from "@/lib/utils";
import { STATE_DOT } from "./state-dot";

/**
 * The office's side panel: the four counts, what needs a person, and every
 * agent with its state - including the agents the floor has no seat for.
 */
export function OfficePanel({
  reading,
  selected,
  onSelect,
}: {
  reading: OfficeReading;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("office");
  const tTime = useTranslations("time");
  const locale = useLocale();
  const tiles: { key: keyof OfficeReading["counts"]; state: AgentState }[] = [
    { key: "working", state: "working" },
    { key: "waiting", state: "waiting" },
    { key: "stuck", state: "stuck" },
    { key: "failed", state: "failed" },
  ];
  const attention = selected
    ? reading.attention.filter((item) => item.run.agent_id === selected)
    : reading.attention;

  return (
    <aside className="bg-card flex min-h-0 flex-col overflow-hidden rounded-xl border">
      <dl className="grid grid-cols-4 gap-px border-b">
        {tiles.map(({ key, state }) => (
          <div key={key} className="px-3 py-3">
            <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <span className={cn("size-2 rounded-full", STATE_DOT[state])} aria-hidden />
              {t(`counts.${key}`)}
            </dt>
            <dd className="text-lg font-semibold tabular-nums">{reading.counts[key]}</dd>
          </div>
        ))}
      </dl>
      <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
        <h2 className="mb-2 text-sm font-semibold">{t("attention.title")}</h2>
        {attention.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("attention.empty")}</p>
        ) : (
          <ul className="space-y-2">
            {attention.slice(0, 20).map(({ run, agentName, state }) => (
              <li key={run.id}>
                <Link
                  href={`${ROUTES.RUNS}?run=${run.id}`}
                  className="hover:bg-muted/60 block rounded-lg border px-3 py-2 text-sm"
                >
                  <span className="flex items-center gap-2">
                    <span className={cn("size-2 rounded-full", STATE_DOT[state])} aria-hidden />
                    <span className="truncate font-medium">{agentName || t("someAgent")}</span>
                    <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                      {t(`states.${state}`)}
                    </span>
                  </span>
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {state === "stuck"
                      ? t("attention.stuck")
                      : state === "failed" && run.error
                        ? run.error
                        : run.started_at
                          ? timeAgo(run.started_at, tTime, locale)
                          : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <h2 className="mt-5 mb-2 text-sm font-semibold">{t("agents.title")}</h2>
        <ul>
          {reading.desks.map(({ agent, state }) => (
            <li key={agent.id}>
              <button
                type="button"
                aria-pressed={selected === agent.id}
                onClick={() => onSelect(agent.id)}
                className={cn(
                  "hover:bg-muted/60 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                  selected === agent.id && "bg-muted",
                )}
              >
                <span className={cn("size-2 rounded-full", STATE_DOT[state])} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{agent.name}</span>
                <span className="text-muted-foreground text-xs">{t(`states.${state}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
