"""Which delegations a run has open, for a surface outside the chat."""

import uuid

from app.agents import live_delegations

AGENT = uuid.uuid4()


def test_a_delegation_is_open_from_its_start_until_it_closes() -> None:
    with live_delegations.tracking() as live:
        live_delegations.opened("a", name="Architect", agent_id=AGENT)
        live_delegations.opened("b", name="Inline helper", agent_id=None)
        assert [(e["name"], e["agent_id"]) for e in live.snapshot()] == [
            ("Architect", str(AGENT)),
            ("Inline helper", None),
        ]

        live_delegations.closed("a")
        live_delegations.closed("missing")
        assert [e["name"] for e in live.snapshot()] == ["Inline helper"]


def test_outside_a_run_nothing_is_recorded() -> None:
    live_delegations.opened("a", name="Architect", agent_id=AGENT)
    live_delegations.closed("a")
    with live_delegations.tracking() as live:
        assert live.snapshot() == []
