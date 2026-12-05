"""Which delegations a run has open right now, for a surface outside the chat.

A delegate's own `AgentRun` row is written when the delegating run ends, because
until then its cost is still being measured (`AgentRunnerService._write_delegations`).
So while the lead of a team is waiting on its architect, run history shows one
running run - the lead's - and nothing anywhere says the architect is working.
The chat that started the run knows, from the `subagent_*` frames, but only that
tab hears them, and a surface without a sink hears nothing at all.

This is the record that does not depend on a sink: the delegation journal opens
an entry when a delegation begins and closes it when the delegation stops
working, and the run's heartbeat writes what is open onto the run's row
(`agent_runs.delegating`). A delegation stopped for a person is closed - it is
waiting, not working - and so is one the run cancelled.

The registry is held in a context variable set for the length of a run, so every
level of a delegation tree and every background delegation task started inside
it writes into the same object: a task copies its context, and the copy refers
to the same registry. Outside a run - a preview, a test - there is no registry
and every call here does nothing.
"""

from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID

OpenDelegation = dict[str, str | None]
"""One delegation as `agent_runs.delegating` stores it: `name`, `agent_id`, `since`."""


@dataclass
class LiveDelegations:
    """The delegations one run has open, keyed by the journal's ledger key."""

    open: dict[str, OpenDelegation] = field(default_factory=dict)

    def snapshot(self) -> list[OpenDelegation]:
        """What is open, oldest first; an empty list when nothing is."""
        return sorted(self.open.values(), key=lambda entry: entry["since"] or "")


_LIVE: ContextVar[LiveDelegations | None] = ContextVar("live_delegations", default=None)


@contextmanager
def tracking() -> Generator[LiveDelegations]:
    """Open a registry for the run executing in this context, and close it after."""
    live = LiveDelegations()
    token = _LIVE.set(live)
    try:
        yield live
    finally:
        _LIVE.reset(token)


def opened(key: str, *, name: str, agent_id: UUID | None) -> None:
    """Record that a delegation began working."""
    live = _LIVE.get()
    if live is not None:
        live.open[key] = {
            "name": name,
            "agent_id": None if agent_id is None else str(agent_id),
            "since": datetime.now(UTC).isoformat(),
        }


def closed(key: str) -> None:
    """Record that a delegation stopped working, however it stopped."""
    live = _LIVE.get()
    if live is not None:
        live.open.pop(key, None)
