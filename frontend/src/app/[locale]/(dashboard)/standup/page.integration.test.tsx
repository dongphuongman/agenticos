import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useOrgStore } from "@/stores";

import StandupPage from "./page";

const state = vi.hoisted(() => ({
  canRuns: true,
  urlParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => state.urlParams,
  usePathname: () => "/standup",
  useParams: () => ({}),
  redirect: vi.fn(),
  permanentRedirect: vi.fn(),
}));

vi.mock("@/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks")>()),
  usePermissions: () => ({ can: () => state.canRuns, isLoading: false }),
}));

describe("StandupPage", () => {
  beforeEach(() => {
    state.canRuns = true;
    state.urlParams = new URLSearchParams();
    useOrgStore.setState({ activeOrgId: null });
  });

  it("frames the standup UI in the caller's locale", () => {
    render(<StandupPage />);
    const frame = screen.getByTitle("Standup board");
    expect(frame.getAttribute("src")).toBe("/standup-ui/index.html?embed=1&lang=en");
    expect(frame.closest("[data-tour='standup-board']")).not.toBeNull();
  });

  it("opens the board on the run named in the URL, encoded", () => {
    state.urlParams = new URLSearchParams({ run: "r 1&x=2" });
    render(<StandupPage />);
    expect(screen.getByTitle("Standup board").getAttribute("src")).toBe(
      "/standup-ui/index.html?embed=1&lang=en&id=r+1%26x%3D2",
    );
  });

  it("passes the active organization to the frame", () => {
    useOrgStore.setState({ activeOrgId: "org-1" });
    render(<StandupPage />);
    expect(screen.getByTitle("Standup board").getAttribute("src")).toBe(
      "/standup-ui/index.html?embed=1&lang=en&org=org-1",
    );
  });

  it("does not mount the board for a caller without runs:view", () => {
    state.canRuns = false;
    render(<StandupPage />);
    expect(screen.getByText("You cannot see runs")).toBeTruthy();
    expect(screen.queryByTitle("Standup board")).toBeNull();
    expect(document.querySelector("[data-tour='standup-board']")).toBeNull();
  });
});
