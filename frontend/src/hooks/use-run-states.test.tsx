import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Perm } from "@/types/permissions";
import { useRunStates } from "./use-run-states";

const useRuns = vi.fn();
const useApprovals = vi.fn();
const useAgents = vi.fn();
let held = new Set<string>();

vi.mock("./use-runs", () => ({
  useRuns: (...args: unknown[]) => useRuns(...args),
  useApprovals: (...args: unknown[]) => useApprovals(...args),
}));
vi.mock("./use-agents", () => ({ useAgents: (...args: unknown[]) => useAgents(...args) }));
vi.mock("./use-permissions", () => ({
  usePermissions: () => ({ can: (perm: string) => held.has(perm) }),
}));

const HOUR = 60 * 60 * 1000;
const at = (ago: number) => new Date(Date.now() - ago).toISOString();
const parked = {
  id: "r1",
  agent_id: "a1",
  status: "awaiting_approval",
  started_at: at(2 * HOUR),
  ended_at: at(HOUR),
};
const failed = { ...parked, id: "r2", status: "failed" };

function queries({
  approvals = [] as { run_id: string }[],
  total = 0,
  error = null as unknown,
  problems = [failed] as (typeof failed)[],
  finished = [] as (typeof failed)[],
} = {}) {
  const refetch = vi.fn();
  // The same arrays every render, as react-query hands back unchanged data.
  const active = { runs: [parked], isLoading: false, error: null, refetch };
  const failures = { runs: problems, isLoading: false, error: null, refetch };
  const completions = { runs: finished, isLoading: false, error: null, refetch };
  useRuns.mockImplementation((_agent: unknown, options: { statuses: string[] }) =>
    options.statuses.includes("running")
      ? active
      : options.statuses.includes("completed")
        ? completions
        : failures,
  );
  const queue = { approvals, total, isLoading: false, error };
  useApprovals.mockReturnValue(queue);
  const agents = { agents: [{ id: "a1", name: "Lead", slug: "lead" }] };
  useAgents.mockReturnValue(agents);
  return refetch;
}

describe("useRunStates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    held = new Set([Perm.runsView, Perm.approvalsDecide, Perm.agentsView]);
  });

  it("calls a parked run with nothing pending stuck when the whole queue was read", () => {
    queries();
    const { result } = renderHook(() => useRunStates());
    expect(result.current.reading.rows[0]?.state).toBe("stuck");
    expect(result.current.reading.counts).toEqual({ working: 0, waiting: 0, stuck: 1, failed: 1 });
    expect(useApprovals).toHaveBeenCalledWith({ enabled: true });
  });

  it("keeps a run with a pending call waiting", () => {
    queries({ approvals: [{ run_id: "r1" }], total: 1 });
    const { result } = renderHook(() => useRunStates());
    expect(result.current.reading.rows[0]?.state).toBe("waiting");
  });

  it("does not guess stuck from a partial or failed queue, or without the permission", () => {
    queries({ approvals: [{ run_id: "x" }], total: 80 });
    expect(renderHook(() => useRunStates()).result.current.reading.counts.stuck).toBe(0);
    queries({ error: new Error("502") });
    expect(renderHook(() => useRunStates()).result.current.reading.counts.stuck).toBe(0);
    held = new Set([Perm.runsView]);
    queries();
    expect(renderHook(() => useRunStates()).result.current.reading.counts.stuck).toBe(0);
    expect(useApprovals).toHaveBeenLastCalledWith({ enabled: false });
    expect(useAgents).toHaveBeenLastCalledWith({ enabled: false });
  });

  it("rereads the states against a clock that moves", () => {
    vi.useFakeTimers();
    queries();
    const { result, unmount } = renderHook(() => useRunStates());
    const before = result.current.reading;
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(result.current.reading).not.toBe(before);
    unmount();
    vi.useRealTimers();
  });

  it("refetches every run read", () => {
    const refetch = queries();
    renderHook(() => useRunStates()).result.current.refetch();
    expect(refetch).toHaveBeenCalledTimes(3);
  });

  it("reads failures apart from completions, a full page of each", () => {
    queries();
    renderHook(() => useRunStates());
    const reads = useRuns.mock.calls.map(
      ([, options]) => options as { statuses: string[]; limit?: number; startedFrom?: string },
    );
    const failures = reads.find((o) => o.statuses.includes("failed"));
    const completions = reads.find((o) => o.statuses.includes("completed"));
    expect(failures?.statuses).not.toContain("completed");
    expect(completions?.statuses).toEqual(["completed"]);
    for (const read of reads) {
      expect(read.limit).toBe(100);
      // The window is applied to the moving clock, never fixed into the key.
      expect(read.startedFrom).toBeUndefined();
    }
  });

  it("leaves out failures and completions older than a day", () => {
    queries({ problems: [{ ...failed, started_at: at(25 * HOUR) }] });
    expect(renderHook(() => useRunStates()).result.current.reading.counts.failed).toBe(0);
  });

  it("hands back the same reading while nothing it is read from changes", () => {
    queries();
    const { result, rerender } = renderHook(() => useRunStates());
    const before = result.current.reading;
    rerender();
    expect(result.current.reading).toBe(before);
  });
});
