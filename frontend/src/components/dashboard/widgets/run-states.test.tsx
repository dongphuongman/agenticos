import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "../../../../messages/en.json";
import { TooltipProvider } from "@/components/ui";
import type { Period } from "@/lib/dashboard/period";
import type { RunStatesReading } from "@/lib/runs/run-states";
import type { AgentRun } from "@/types/runs";
import { RunStatesWidget } from "./run-states";

const useRunStatesMock = vi.fn();
vi.mock("@/hooks", () => ({ useRunStates: () => useRunStatesMock() }));

const PERIOD: Period = { preset: "30d", from: "2026-09-14", to: "2026-10-13" };
const run = (id: string) => ({ id, agent_id: "a1" }) as AgentRun;

function renderWidget(state: Partial<ReturnType<typeof base>>) {
  useRunStatesMock.mockReturnValue({ ...base(), ...state });
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <TooltipProvider>
        <RunStatesWidget title="Run status" hint="" period={PERIOD} />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );
}

const reading = (over: Partial<RunStatesReading> = {}): RunStatesReading => ({
  rows: [],
  counts: { working: 2, waiting: 1, stuck: 1, failed: 3 },
  attention: [],
  ...over,
});

function base() {
  return { reading: reading(), isLoading: false, error: null as unknown, refetch: vi.fn() };
}

describe("RunStatesWidget", () => {
  beforeEach(() => vi.clearAllMocks());

  it("counts each state and says when nothing needs a person", () => {
    renderWidget({});
    const stuck = screen.getByText("Stuck").closest("div");
    expect(stuck?.textContent).toContain("1");
    expect(screen.getByText("Failed today").closest("div")?.textContent).toContain("3");
    expect(screen.getByText("Nothing needs you")).toBeInTheDocument();
  });

  it("links the three runs that need somebody most, naming an unlisted agent generically", () => {
    renderWidget({
      reading: reading({
        attention: [
          { run: run("r1"), agentName: "Lead", state: "stuck" },
          { run: run("r2"), agentName: "", state: "waiting" },
          { run: run("r3"), agentName: "QA", state: "failed" },
          { run: run("r4"), agentName: "Ops", state: "failed" },
        ],
      }),
    });
    const links = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("href")?.includes("run="));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/runs?run=r1",
      "/runs?run=r2",
      "/runs?run=r3",
    ]);
    expect(screen.getByText("An agent")).toBeInTheDocument();
    expect(screen.queryByText("Ops")).not.toBeInTheDocument();
  });

  it("shows the loading skeleton, then an error with a retry", async () => {
    renderWidget({ isLoading: true });
    expect(screen.queryByText("Working")).not.toBeInTheDocument();
    const refetch = vi.fn();
    renderWidget({ error: new Error("502"), refetch });
    await userEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    expect(refetch).toHaveBeenCalled();
  });
});
