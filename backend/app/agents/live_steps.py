"""Every tool call an agent makes, recorded as a step of the run's activity.

Nexa Standup draws a run as a call: the lead and each delegate, and what each of them
is doing now. The transcript cannot say - it is written when the run ends, and a
delegate's own steps are not in it at all - and the `subagent_*` frames reach only
a chat tab that is watching. So every agent the factory builds carries this, and it
files each call under whoever made it: the run's own agent, or the delegation the
journal says is executing (`acting_delegation_key`). The run's heartbeat writes what
it gathered (`app.agents.live_delegations`); outside a run nothing is recorded.

The title is the first short text argument the call carries - the file read, the
command run, the query searched - cut to `live_delegations.MAX_TITLE`. It is what a
holder of `runs:view` already reads in the transcript, never anything more.
"""

from dataclasses import dataclass
from typing import Any

from pydantic_ai.capabilities import AbstractCapability, WrapToolExecuteHandler
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.tools import RunContext, ToolDefinition

from app.agents import live_delegations
from app.agents.deps import AgentDeps

#: The arguments that usually say what a call is about, read first and in this order.
_TITLE_KEYS = (
    "description",
    "path",
    "file_path",
    "command",
    "query",
    "url",
    "subagent_type",
    "name",
)


def step_title(args: dict[str, Any]) -> str | None:
    """A short label for a call, from its arguments; `None` when none is text."""
    for key in _TITLE_KEYS:
        value = args.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    for value in args.values():
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


@dataclass
class RecordLiveSteps(AbstractCapability[AgentDeps]):
    """File each tool call under the agent making it, as it starts and as it ends."""

    async def wrap_tool_execute(
        self,
        ctx: RunContext[AgentDeps],
        *,
        call: ToolCallPart,
        tool_def: ToolDefinition,
        args: dict[str, Any],
        handler: WrapToolExecuteHandler,
    ) -> Any:
        # Deferred: the subagents capability imports the factory, which builds this.
        from app.agents.capabilities.subagents import acting_delegation_key

        key = acting_delegation_key()
        call_id = call.tool_call_id
        live_delegations.step_started(
            key, call_id=call_id, tool=tool_def.name, title=step_title(args)
        )
        try:
            result = await handler(args)
        except BaseException:
            live_delegations.step_ended(key, call_id=call_id, ok=False)
            raise
        live_delegations.step_ended(key, call_id=call_id, ok=True)
        return result
