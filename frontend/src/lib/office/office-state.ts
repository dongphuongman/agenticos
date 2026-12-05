import type { AgentRun, RunStatus } from "@/types/runs";

/**
 * What the office shows: each agent's state, read from its runs.
 *
 * Pure, so the 3D scene, its side panel and the dashboard card agree on one
 * reading of the same rows.
 */

export type AgentState = "stuck" | "waiting" | "working" | "failed" | "done" | "idle";

/** Which state wins when an agent has runs in several. */
const PRIORITY: AgentState[] = ["stuck", "waiting", "working", "failed", "done", "idle"];

export const ACTIVE_STATUSES: RunStatus[] = ["running", "awaiting_approval", "awaiting_answer"];
export const PROBLEM_STATUSES: RunStatus[] = ["failed", "budget_exceeded", "loop_stopped"];

/** A finished run lights the agent's desk this long after it ended. */
export const DONE_FOR_MS = 30 * 60 * 1000;

/**
 * A parked run is stuck once nothing is pending on it for this long: every call
 * was decided and nothing continued it. The grace covers the seconds between a
 * decision and the continuation job claiming the run.
 */
export const STUCK_AFTER_MS = 60 * 1000;

export interface OfficeAgent {
  id: string;
  name: string;
}

export interface AgentDesk {
  agent: OfficeAgent;
  state: AgentState;
  /** The run the state comes from; null for an idle agent. */
  run: AgentRun | null;
}

export interface Attention {
  run: AgentRun;
  agentName: string;
  state: "stuck" | "waiting" | "failed";
}

export interface OfficeReading {
  desks: AgentDesk[];
  counts: Record<"working" | "waiting" | "stuck" | "failed", number>;
  attention: Attention[];
}

/**
 * The state one run puts its agent in.
 *
 * `pendingRunIds` is the set of runs with a call still waiting on somebody,
 * or null when the caller cannot read the whole queue - then a parked run is
 * only ever "waiting", never called stuck on a guess.
 */
export function runState(
  run: AgentRun,
  pendingRunIds: ReadonlySet<string> | null,
  now: number,
): AgentState {
  switch (run.status) {
    case "running":
      return "working";
    case "awaiting_answer":
      return "waiting";
    case "awaiting_approval": {
      if (pendingRunIds === null || pendingRunIds.has(run.id)) return "waiting";
      const parkedAt = run.ended_at ? Date.parse(run.ended_at) : now;
      return now - parkedAt >= STUCK_AFTER_MS ? "stuck" : "waiting";
    }
    case "completed": {
      const endedAt = run.ended_at ? Date.parse(run.ended_at) : 0;
      return now - endedAt < DONE_FOR_MS ? "done" : "idle";
    }
    default:
      return PROBLEM_STATUSES.includes(run.status) ? "failed" : "idle";
  }
}

const startedAt = (run: AgentRun): number => (run.started_at ? Date.parse(run.started_at) : 0);

/**
 * Among agents in the same state, who comes first: an agent delegating on its
 * own run, then one on its own run, then one working for somebody else's. The
 * first desk is the lead's seat in the glass room, so a team lead keeps it
 * whatever its delegates are called.
 */
function role(desk: AgentDesk): number {
  if (!desk.run || desk.run.agent_id !== desk.agent.id) return 2;
  return desk.run.delegating?.length ? 0 : 1;
}

/**
 * Read the office from the agents and their recent runs.
 *
 * An agent's state is its most urgent live run, else its latest finished one:
 * a failure an hour ago stops showing once the agent answered since.
 */
export function readOffice(
  agents: OfficeAgent[],
  runs: AgentRun[],
  pendingRunIds: ReadonlySet<string> | null,
  now: number,
): OfficeReading {
  const byId = new Map<string, AgentRun>();
  for (const run of runs) byId.set(run.id, run);
  const unique = [...byId.values()].sort((a, b) => startedAt(b) - startedAt(a));
  const names = new Map(agents.map((agent) => [agent.id, agent.name]));
  const byName = new Map(agents.map((agent) => [agent.name, agent.id]));

  const counts = { working: 0, waiting: 0, stuck: 0, failed: 0 };
  const attention: Attention[] = [];
  const best = new Map<string, { state: AgentState; run: AgentRun }>();
  const finished = new Set<string>();

  for (const run of unique) {
    const state = runState(run, pendingRunIds, now);
    if (state === "working" || state === "waiting" || state === "stuck" || state === "failed") {
      counts[state] += 1;
    }
    if (state === "stuck" || state === "waiting" || state === "failed") {
      attention.push({ run, agentName: names.get(run.agent_id) ?? "", state });
    }
    const live = state === "working" || state === "waiting" || state === "stuck";
    // Only the newest finished run speaks for an agent; older ones are history.
    if (!live) {
      if (finished.has(run.agent_id)) continue;
      finished.add(run.agent_id);
    }
    const hold = (agentId: string, held: AgentState) => {
      const current = best.get(agentId);
      if (!current || PRIORITY.indexOf(held) < PRIORITY.indexOf(current.state)) {
        best.set(agentId, { state: held, run });
      }
    };
    hold(run.agent_id, state);
    // A delegate's own row is written when the run that delegated ends, so a
    // running run names the agents working for it. Matched by name when the
    // delegate is an inline specialist that shares a published agent's name.
    if (state === "working") {
      for (const delegate of run.delegating ?? []) {
        const id =
          delegate.agent_id && names.has(delegate.agent_id)
            ? delegate.agent_id
            : byName.get(delegate.name);
        if (id) hold(id, "working");
      }
    }
  }

  const desks = agents
    .map((agent) => {
      const held = best.get(agent.id);
      return held && held.state !== "idle"
        ? { agent, state: held.state, run: held.run }
        : { agent, state: "idle" as const, run: null };
    })
    .sort(
      (a, b) =>
        PRIORITY.indexOf(a.state) - PRIORITY.indexOf(b.state) ||
        role(a) - role(b) ||
        a.agent.name.localeCompare(b.agent.name),
    );

  const rank = { stuck: 0, waiting: 1, failed: 2 };
  attention.sort((a, b) => rank[a.state] - rank[b.state] || startedAt(b.run) - startedAt(a.run));
  return { desks, counts, attention };
}
