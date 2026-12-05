import { describe, expect, it } from "vitest";

import type { AgentRun, RunStatus } from "@/types/runs";
import { DONE_FOR_MS, readOffice, runState, STUCK_AFTER_MS } from "./office-state";

const NOW = Date.parse("2026-12-05T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();

let seq = 0;
function run(status: RunStatus, over: Partial<AgentRun> = {}): AgentRun {
  seq += 1;
  return {
    id: `run-${seq}`,
    agent_id: "a1",
    status,
    started_at: ago(10 * 60 * 1000 - seq),
    ended_at: status === "running" ? null : ago(5 * 60 * 1000),
    ...over,
  } as AgentRun;
}

describe("runState", () => {
  it("reads a running run as working and an unanswered question as waiting", () => {
    expect(runState(run("running"), new Set(), NOW)).toBe("working");
    expect(runState(run("awaiting_answer"), new Set(), NOW)).toBe("waiting");
  });

  it("calls a parked run stuck only when nothing is pending on it past the grace", () => {
    const parked = run("awaiting_approval");
    expect(runState(parked, new Set([parked.id]), NOW)).toBe("waiting");
    expect(runState(parked, new Set(), NOW)).toBe("stuck");
    const fresh = run("awaiting_approval", { ended_at: ago(STUCK_AFTER_MS - 1) });
    expect(runState(fresh, new Set(), NOW)).toBe("waiting");
    expect(runState(run("awaiting_approval", { ended_at: null }), new Set(), NOW)).toBe("waiting");
  });

  it("never guesses stuck when the queue could not be read whole", () => {
    expect(runState(run("awaiting_approval"), null, NOW)).toBe("waiting");
  });

  it("shows a finished run as done for a while, then idle", () => {
    expect(runState(run("completed"), null, NOW)).toBe("done");
    expect(runState(run("completed", { ended_at: ago(DONE_FOR_MS) }), null, NOW)).toBe("idle");
    expect(runState(run("completed", { ended_at: null }), null, NOW)).toBe("idle");
  });

  it("reads every problem status as failed and the rest as idle", () => {
    for (const status of ["failed", "budget_exceeded", "loop_stopped"] as const) {
      expect(runState(run(status), null, NOW)).toBe("failed");
    }
    expect(runState(run("cancelled"), null, NOW)).toBe("idle");
    expect(runState(run("guardrail_blocked"), null, NOW)).toBe("idle");
  });
});

describe("readOffice", () => {
  const agents = [
    { id: "a1", name: "Lead" },
    { id: "a2", name: "Backend" },
    { id: "a3", name: "Archivist" },
  ];

  it("puts each agent in its most urgent live state and counts every run", () => {
    const working = run("running", { agent_id: "a1" });
    const stuck = run("awaiting_approval", { agent_id: "a1" });
    const failed = run("failed", { agent_id: "a2" });
    const reading = readOffice(agents, [working, stuck, failed, working], new Set(), NOW);

    expect(reading.desks.map((d) => [d.agent.name, d.state])).toEqual([
      ["Lead", "stuck"],
      ["Backend", "failed"],
      ["Archivist", "idle"],
    ]);
    expect(reading.desks[0]?.run?.id).toBe(stuck.id);
    expect(reading.desks[2]?.run).toBeNull();
    expect(reading.counts).toEqual({ working: 1, waiting: 0, stuck: 1, failed: 1 });
    expect(reading.attention.map((a) => [a.state, a.agentName])).toEqual([
      ["stuck", "Lead"],
      ["failed", "Backend"],
    ]);
  });

  it("seats the agents a running run delegated to at their desks, while their rows do not exist", () => {
    const lead = run("running", {
      agent_id: "a1",
      delegating: [
        { name: "Backend", agent_id: "a2", since: ago(1000) },
        { name: "Archivist", agent_id: null, since: ago(1000) },
        { name: "Somebody invented", agent_id: "gone", since: ago(1000) },
      ],
    });
    const earlierFailure = run("failed", { agent_id: "a2" });
    const reading = readOffice(agents, [lead, earlierFailure], new Set(), NOW);

    // The lead takes the first seat - the glass room - ahead of its delegates,
    // whose names sort before its own.
    expect(reading.desks.map((d) => [d.agent.name, d.state])).toEqual([
      ["Lead", "working"],
      ["Archivist", "working"],
      ["Backend", "working"],
    ]);
    expect(reading.desks[2]?.run?.id).toBe(lead.id);
    // One run is working, however many agents it keeps busy.
    expect(reading.counts.working).toBe(1);
  });

  it("seats an agent on its own run before one working for somebody else's", () => {
    const lead = run("running", {
      agent_id: "a3",
      delegating: [{ name: "Backend", agent_id: "a2", since: ago(1000) }],
    });
    const alone = run("running", { agent_id: "a1" });
    const reading = readOffice(agents, [lead, alone], null, NOW);
    expect(reading.desks.map((d) => d.agent.name)).toEqual(["Archivist", "Lead", "Backend"]);
  });

  it("does not seat a delegate of a run that is no longer running", () => {
    const parked = run("awaiting_approval", {
      agent_id: "a1",
      delegating: [{ name: "Backend", agent_id: "a2", since: ago(1000) }],
    });
    const reading = readOffice(agents, [parked], null, NOW);
    expect(reading.desks.find((d) => d.agent.id === "a2")?.state).toBe("idle");
  });

  it("lets only an agent's newest finished run speak for it", () => {
    const answered = run("completed", { agent_id: "a2", started_at: ago(1000) });
    const olderFailure = run("failed", { agent_id: "a2", started_at: ago(60 * 60 * 1000) });
    const reading = readOffice(agents, [olderFailure, answered], null, NOW);
    expect(reading.desks.find((d) => d.agent.id === "a2")?.state).toBe("done");
    // The failure is still counted and listed: it happened.
    expect(reading.counts.failed).toBe(1);
  });

  it("orders the attention list stuck, waiting, then failed, newest first within each", () => {
    const oldWait = run("awaiting_answer", { agent_id: "a3", started_at: ago(50_000) });
    const newWait = run("awaiting_answer", { agent_id: "zz", started_at: ago(1000) });
    const failure = run("failed", { agent_id: "a3", started_at: null });
    const reading = readOffice(agents, [failure, oldWait, newWait], new Set(), NOW);
    expect(reading.attention.map((a) => a.run.id)).toEqual([newWait.id, oldWait.id, failure.id]);
    // A run of an agent the caller cannot list has no name, and no desk.
    expect(reading.attention[0]?.agentName).toBe("");
    expect(reading.desks).toHaveLength(3);
  });

  it("sorts agents in the same state by name", () => {
    const reading = readOffice(agents, [], null, NOW);
    expect(reading.desks.map((d) => d.agent.name)).toEqual(["Archivist", "Backend", "Lead"]);
  });
});
