import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Perm } from "@/types/permissions";
import { useOffice } from "./use-office";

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

const parked = {
  id: "r1",
  agent_id: "a1",
  status: "awaiting_approval",
  started_at: "2026-01-05T10:00:00Z",
  ended_at: "2026-01-05T10:05:00Z",
};
const failed = { ...parked, id: "r2", status: "failed" };

function queries({
  approvals = [] as { run_id: string }[],
  total = 0,
  error = null as unknown,
} = {}) {
  const refetch = vi.fn();
  useRuns.mockImplementation((_agent: unknown, options: { statuses: string[] }) =>
    options.statuses.includes("running")
      ? { runs: [parked], isLoading: false, error: null, refetch }
      : { runs: [failed], isLoading: false, error: null, refetch },
  );
  useApprovals.mockReturnValue({ approvals, total, isLoading: false, error });
  useAgents.mockReturnValue({ agents: [{ id: "a1", name: "Lead", slug: "lead" }] });
  return refetch;
}

describe("useOffice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    held = new Set([Perm.runsView, Perm.approvalsDecide, Perm.agentsView]);
  });

  it("calls a parked run with nothing pending stuck when the whole queue was read", () => {
    queries();
    const { result } = renderHook(() => useOffice());
    expect(result.current.reading.desks[0]?.state).toBe("stuck");
    expect(result.current.reading.counts).toEqual({ working: 0, waiting: 0, stuck: 1, failed: 1 });
    expect(useApprovals).toHaveBeenCalledWith({ enabled: true });
  });

  it("keeps a run with a pending call waiting", () => {
    queries({ approvals: [{ run_id: "r1" }], total: 1 });
    const { result } = renderHook(() => useOffice());
    expect(result.current.reading.desks[0]?.state).toBe("waiting");
  });

  it("does not guess stuck from a partial or failed queue, or without the permission", () => {
    queries({ approvals: [{ run_id: "x" }], total: 80 });
    expect(renderHook(() => useOffice()).result.current.reading.counts.stuck).toBe(0);
    queries({ error: new Error("502") });
    expect(renderHook(() => useOffice()).result.current.reading.counts.stuck).toBe(0);
    held = new Set([Perm.runsView]);
    queries();
    expect(renderHook(() => useOffice()).result.current.reading.counts.stuck).toBe(0);
    expect(useApprovals).toHaveBeenLastCalledWith({ enabled: false });
    expect(useAgents).toHaveBeenLastCalledWith({ enabled: false });
  });

  it("rereads the states against a clock that moves", () => {
    vi.useFakeTimers();
    queries();
    const { result, unmount } = renderHook(() => useOffice());
    const before = result.current.reading;
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(result.current.reading).not.toBe(before);
    unmount();
    vi.useRealTimers();
  });

  it("refetches both run reads", () => {
    const refetch = queries();
    renderHook(() => useOffice()).result.current.refetch();
    expect(refetch).toHaveBeenCalledTimes(2);
  });
});
