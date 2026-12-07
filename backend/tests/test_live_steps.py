"""Every tool call is filed under the agent that made it, for Nexa Standup."""

from typing import Any
from unittest.mock import MagicMock

import pytest
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.tools import ToolDefinition

from app.agents import live_delegations
from app.agents.capabilities.subagents import _journal
from app.agents.live_steps import RecordLiveSteps, step_title

pytestmark = pytest.mark.anyio


def test_the_title_prefers_what_the_call_is_about() -> None:
    assert step_title({"limit": 3, "path": " src/app.py ", "query": "q"}) == "src/app.py"
    assert step_title({"other": "free text"}) == "free text"
    assert step_title({"n": 1, "blank": "  "}) is None


async def call(capability: RecordLiveSteps, handler: Any) -> Any:
    return await capability.wrap_tool_execute(
        MagicMock(),
        call=ToolCallPart(tool_name="read", args={"path": "a.py"}, tool_call_id="c1"),
        tool_def=ToolDefinition(name="read"),
        args={"path": "a.py"},
        handler=handler,
    )


async def test_a_lead_call_is_recorded_as_it_starts_and_ends() -> None:
    async def handler(args: dict[str, Any]) -> str:
        assert live.activity()["lead"][0]["end"] is None
        return "done"

    with live_delegations.tracking() as live:
        assert await call(RecordLiveSteps(), handler) == "done"
        [step] = live.activity()["lead"]

    assert (step["tool"], step["title"], step["ok"]) == ("read", "a.py", True)


async def test_a_delegate_call_lands_under_its_delegation_and_a_failure_is_marked() -> None:
    async def handler(args: dict[str, Any]) -> str:
        raise RuntimeError("boom")

    delegation = MagicMock(ledger_key="k1")
    with live_delegations.tracking() as live:
        live_delegations.opened("k1", name="Architect", agent_id=None)
        token = _journal._CURRENT.set(delegation)
        try:
            with pytest.raises(RuntimeError):
                await call(RecordLiveSteps(), handler)
        finally:
            _journal._CURRENT.reset(token)
        activity = live.activity()

    assert activity["lead"] == []
    assert [(s["tool"], s["ok"]) for s in activity["members"][0]["steps"]] == [("read", False)]
