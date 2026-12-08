import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { useOrgStore } from "@/stores";

import { StandupWindow } from "./standup-window";

const state = vi.hoisted(() => ({ canRuns: true, isLoaded: true }));

vi.mock("@/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks")>()),
  usePermissions: () => ({ can: () => state.canRuns, isLoaded: state.isLoaded }),
}));

beforeEach(() => {
  state.canRuns = true;
  state.isLoaded = true;
  useOrgStore.setState({ activeOrgId: "org-1" });
});

it("is the board's frame alone, in the caller's locale and organization", () => {
  render(<StandupWindow />);
  expect(screen.getByTitle("Standup board").getAttribute("src")).toBe(
    "/standup-ui/index.html?embed=1&lang=en&org=org-1",
  );
});

it("says why there is no board for somebody who may not view runs", () => {
  state.canRuns = false;
  render(<StandupWindow />);
  expect(screen.queryByTitle("Standup board")).toBeNull();
  expect(screen.getByText("You cannot see runs")).toBeInTheDocument();
});

it("decides nothing until the permissions are in", () => {
  state.isLoaded = false;
  state.canRuns = false;
  const { container } = render(<StandupWindow />);
  expect(container).toBeEmptyDOMElement();
});
