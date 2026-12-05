import type { AgentState } from "@/lib/office/office-state";

/** The dot beside a state, in the console's own palette rather than the scene's. */
export const STATE_DOT: Record<AgentState, string> = {
  working: "bg-blue-500",
  waiting: "bg-amber-500",
  stuck: "bg-orange-600",
  failed: "bg-red-500",
  done: "bg-emerald-500",
  idle: "bg-muted-foreground/50",
};
