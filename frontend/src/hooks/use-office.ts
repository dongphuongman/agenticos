"use client";

import { useEffect, useState } from "react";

import {
  ACTIVE_STATUSES,
  PROBLEM_STATUSES,
  readOffice,
  type OfficeReading,
} from "@/lib/office/office-state";
import { Perm } from "@/types/permissions";
import { useAgents } from "./use-agents";
import { usePermissions } from "./use-permissions";
import { useApprovals, useRuns } from "./use-runs";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The office's reading of the organization: who is working, waiting, stuck or
 * failed, polled while it is open.
 *
 * Live runs are read every ten seconds, the last day's endings every thirty. A
 * parked run is called stuck only by a caller who can read the whole approvals
 * queue; anybody else sees it as waiting.
 */
export function useOffice(): {
  reading: OfficeReading;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
} {
  const { can } = usePermissions();
  const canRuns = can(Perm.runsView);
  const canDecide = can(Perm.approvalsDecide);
  // Fixed for the page's life, so the query key does not change every render.
  const [since] = useState(() => new Date(Date.now() - DAY_MS).toISOString());
  // The clock the states are read against: a parked run turns stuck, and a
  // finished one idle, with nothing new fetched.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

  const active = useRuns(undefined, {
    statuses: ACTIVE_STATUSES,
    enabled: canRuns,
    refetchIntervalMs: 10_000,
  });
  const recent = useRuns(undefined, {
    statuses: [...PROBLEM_STATUSES, "completed"],
    startedFrom: since,
    enabled: canRuns,
    refetchIntervalMs: 30_000,
  });
  const queue = useApprovals({ enabled: canDecide });
  const { agents } = useAgents({ enabled: can(Perm.agentsView) });

  const wholeQueue =
    canDecide && !queue.isLoading && !queue.error && queue.total <= queue.approvals.length;
  const pending = wholeQueue ? new Set(queue.approvals.map((a) => a.run_id)) : null;

  return {
    reading: readOffice(
      agents.map((agent) => ({ id: agent.id, name: agent.name })),
      [...active.runs, ...recent.runs],
      pending,
      now,
    ),
    isLoading: active.isLoading || recent.isLoading,
    error: active.error ?? recent.error,
    refetch: () => {
      void active.refetch();
      void recent.refetch();
    },
  };
}
