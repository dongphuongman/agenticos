"use client";

import { useEffect, useMemo, useState } from "react";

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
/** The API's largest page: the default 50 let a busy day's newer completions push failures out. */
const PAGE = 100;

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
    limit: PAGE,
  });
  // Failures apart from completions, newest first: in one list, a day's newer
  // completions pushed older failures off the page and out of the count.
  const problems = useRuns(undefined, {
    statuses: PROBLEM_STATUSES,
    enabled: canRuns,
    refetchIntervalMs: 30_000,
    limit: PAGE,
  });
  const finished = useRuns(undefined, {
    statuses: ["completed"],
    enabled: canRuns,
    refetchIntervalMs: 30_000,
    limit: PAGE,
  });
  const queue = useApprovals({ enabled: canDecide });
  const { agents } = useAgents({ enabled: can(Perm.agentsView) });

  const wholeQueue =
    canDecide && !queue.isLoading && !queue.error && queue.total <= queue.approvals.length;
  const approvals = queue.approvals;
  // Read once per change of what it is read from, not on every render: the
  // scene resets its desks whenever the reading is a new object.
  const reading = useMemo(
    () =>
      readOffice(
        agents.map((agent) => ({ id: agent.id, name: agent.name })),
        [
          ...active.runs,
          // The last day, read against the moving clock rather than a window
          // fixed in the query, so a tab left open overnight still means today
          // and the query key never changes under it.
          ...[...problems.runs, ...finished.runs].filter(
            (run) => run.started_at !== null && Date.parse(run.started_at) >= now - DAY_MS,
          ),
        ],
        wholeQueue ? new Set(approvals.map((a) => a.run_id)) : null,
        now,
      ),
    [agents, active.runs, problems.runs, finished.runs, wholeQueue, approvals, now],
  );

  return {
    reading,
    isLoading: active.isLoading || problems.isLoading || finished.isLoading,
    error: active.error ?? problems.error ?? finished.error,
    refetch: () => {
      void active.refetch();
      void problems.refetch();
      void finished.refetch();
    },
  };
}
