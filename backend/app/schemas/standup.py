"""The agent-standup wire format, as the vendored standup page reads it.

Field names are the page's, not this API's usual snake case: the console proxies
`/standup-api/<x>` to these routes verbatim, so a camel-case name is a
serialization alias and nothing renames it on the way.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

StandupState = Literal["working", "blocked", "idle"]
StandupEventKind = Literal["user", "say", "tools", "results", "order", "finish", "report"]
StandupToolKind = Literal["read", "cmd", "edit", "grep", "web"]


class _Wire(BaseModel):
    model_config = ConfigDict(populate_by_name=True)


class StandupBoardRow(_Wire):
    """One run as a card of the page's board."""

    proj: str
    id: str
    title: str
    mtime: int = Field(description="When the run last moved, epoch ms")
    state: StandupState
    tool: str = Field(description="The tool the run is in now; empty when none")
    age_ms: int = Field(serialization_alias="ageMs")
    sub_active: int = Field(serialization_alias="subActive")
    sub_total: int = Field(serialization_alias="subTotal")
    asked: int = Field(description="When the run was asked, epoch ms")
    since: int | None = Field(default=None, description="When the current state began, epoch ms")
    ask: str | None = Field(default=None, description="What a blocked run waits on")
    done: bool | None = None


class StandupCurrent(_Wire):
    """The run the call should follow; `id` is null when the organization has none."""

    proj: str
    id: str | None


class StandupAgent(_Wire):
    id: str
    role: str
    type: str
    name: str | None = None
    parent: str | None = None
    started_at: int | None = Field(default=None, serialization_alias="startedAt")


class StandupToolDetail(_Wire):
    kind: StandupToolKind


class StandupTool(_Wire):
    id: str
    name: str
    arg: str
    d: StandupToolDetail | None = None


class StandupResult(_Wire):
    id: str
    err: bool
    out: str


class StandupEvent(_Wire):
    """One step of the timeline; which optional fields are present depends on `kind`."""

    k: str = Field(description="A stable key; the page merges a delta by it")
    ts: int = Field(description="Epoch ms")
    t: int = Field(default=0, description="Ms since the timeline's first event")
    agent: str
    kind: StandupEventKind
    to: str | None = None
    title: str | None = None
    text: str | None = None
    tools: list[StandupTool] | None = None
    items: list[StandupResult] | None = None


class StandupCost(_Wire):
    usd: float
    final: bool


class StandupSession(_Wire):
    """A run as the page's timeline; `ep` changes once, when the run ends."""

    id: str
    proj: str
    project: str
    agents: list[StandupAgent]
    events: list[StandupEvent]
    ep: str
    seq: int
    duration_ms: int = Field(serialization_alias="durationMs")
    cost: StandupCost


class StandupResync(_Wire):
    """The page's position belongs to another feed; it reloads the whole timeline."""

    resync: Literal[True] = True
