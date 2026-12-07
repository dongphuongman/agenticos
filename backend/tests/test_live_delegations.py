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


def test_steps_are_filed_under_the_lead_or_the_delegation_that_took_them() -> None:
    with live_delegations.tracking() as live:
        live_delegations.step_started(None, call_id="c1", tool="read", title="x" * 500)
        live_delegations.opened("a", name="Architect", agent_id=AGENT)
        live_delegations.step_started("a", call_id="c2", tool="search", title=None)
        live_delegations.step_ended("a", call_id="c2", ok=False)
        live_delegations.step_ended(None, call_id="c1", ok=True)
        live_delegations.step_started("gone", call_id="c3", tool="x", title=None)
        live_delegations.step_ended("gone", call_id="c3", ok=True)
        live_delegations.closed("a")

        activity = live.activity()

    assert [(s["tool"], s["ok"], len(s["title"] or "")) for s in activity["lead"]] == [
        ("read", True, live_delegations.MAX_TITLE)
    ]
    [member] = activity["members"]
    assert (member["name"], member["agent_id"]) == ("Architect", str(AGENT))
    assert member["until"] is not None
    assert [(s["tool"], s["ok"], s["end"] is not None) for s in member["steps"]] == [
        ("search", False, True)
    ]


def test_activity_is_bounded_oldest_first() -> None:
    with live_delegations.tracking() as live:
        for n in range(live_delegations.MAX_STEPS + 5):
            live_delegations.step_started(None, call_id=f"c{n}", tool="t", title=None)
        for n in range(live_delegations.MAX_MEMBERS + 2):
            live.member_opened(f"k{n}", name=f"m{n}", agent_id=None, since=f"2026-01-01T00:{n:02d}")

        activity = live.activity()

    assert len(activity["lead"]) == live_delegations.MAX_STEPS
    assert activity["lead"][0]["id"] == "c5"
    assert len(activity["members"]) == live_delegations.MAX_MEMBERS
    assert activity["members"][0]["key"] == "k2"


def test_a_resumed_run_keeps_what_its_earlier_leg_recorded() -> None:
    with live_delegations.tracking() as first:
        live_delegations.step_started(None, call_id="old", tool="t", title=None)
        live_delegations.opened("a", name="Architect", agent_id=None)
        stored = first.activity()

    with live_delegations.tracking() as live:
        live_delegations.step_started(None, call_id="new", tool="t", title=None)
        live.resume(stored)
        live.resume(None)
        activity = live.activity()

    assert [s["id"] for s in activity["lead"]] == ["old", "new"]
    assert [m["key"] for m in activity["members"]] == ["a"]


def test_outside_a_run_steps_are_not_recorded() -> None:
    live_delegations.step_started(None, call_id="c", tool="t", title=None)
    live_delegations.step_ended(None, call_id="c", ok=True)
    with live_delegations.tracking() as live:
        assert live.activity()["lead"] == []
