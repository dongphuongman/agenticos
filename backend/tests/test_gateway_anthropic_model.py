"""A custom Anthropic-compatible endpoint is sent one cache breakpoint fewer than Anthropic allows.

A gateway in front of Anthropic may add a breakpoint of its own, and Anthropic refuses
a fifth ("A maximum of 4 blocks with cache_control may be provided. Found 5.").
"""

import json
from typing import Any

import httpx2 as httpx
import pytest
from pydantic_ai.messages import (
    CachePoint,
    ModelMessage,
    ModelRequest,
    ModelResponse,
    SystemPromptPart,
    ToolCallPart,
    ToolReturnPart,
    UserPromptPart,
)
from pydantic_ai.models import ModelRequestParameters
from pydantic_ai.models.anthropic import AnthropicModel, AnthropicModelSettings
from pydantic_ai.providers.anthropic import AnthropicProvider
from pydantic_ai.settings import ModelSettings
from pydantic_ai.tools import ToolDefinition

from app.agents.gateway_anthropic_model import GATEWAY_CACHE_POINTS, GatewayAnthropicModel
from app.agents.model_resolver import PROMPT_CACHE, ResolvedCredential, build_model
from app.core.secret_kinds import ApiKeySecret

pytestmark = pytest.mark.anyio

_ANSWER = {
    "id": "msg_offline",
    "type": "message",
    "role": "assistant",
    "model": "claude-haiku-5-5",
    "content": [{"type": "text", "text": "done"}],
    "stop_reason": "end_turn",
    "usage": {"input_tokens": 1, "output_tokens": 1},
}


def _breakpoints(body: dict[str, Any]) -> list[str]:
    system = body.get("system")
    found = [
        f"system[{i}]"
        for i, block in enumerate(system if isinstance(system, list) else [])
        if "cache_control" in block
    ]
    found += [
        f"tools[{i}]" for i, tool in enumerate(body.get("tools", [])) if "cache_control" in tool
    ]
    found += [
        f"messages[{m}].content[{b}]"
        for m, message in enumerate(body["messages"])
        if isinstance(message["content"], list)
        for b, block in enumerate(message["content"])
        if "cache_control" in block
    ]
    if "cache_control" in body:
        found.append("automatic")
    return found


def _tool_run() -> list[ModelMessage]:
    """A run two tool calls in, with a reminder cached in the middle of it.

    What a research agent's request looks like by its fourth step: the request that
    carried the first five breakpoints to Anthropic.
    """
    return [
        ModelRequest(
            parts=[
                SystemPromptPart("You collect yesterday's news."),
                UserPromptPart(["Reminder: cite every source.", CachePoint(), "AI news yesterday"]),
            ]
        ),
        ModelResponse(parts=[ToolCallPart("search", {"q": "AI"}, tool_call_id="call_1")]),
        ModelRequest(parts=[ToolReturnPart("search", "ten results", tool_call_id="call_1")]),
        ModelResponse(parts=[ToolCallPart("search", {"q": "fintech"}, tool_call_id="call_2")]),
        ModelRequest(parts=[ToolReturnPart("search", "eight results", tool_call_id="call_2")]),
    ]


async def _send(model_class: type[AnthropicModel], settings: ModelSettings) -> dict[str, Any]:
    sent: list[dict[str, Any]] = []

    def transport(request: httpx.Request) -> httpx.Response:
        sent.append(json.loads(request.content))
        return httpx.Response(200, json=_ANSWER)

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        model = model_class(
            "claude-haiku-5-5",
            provider=AnthropicProvider(api_key="offline-test", http_client=client),
        )
        parameters = ModelRequestParameters(
            function_tools=[
                ToolDefinition(name="search", parameters_json_schema={"type": "object"})
            ]
        )
        await model.request(_tool_run(), {"max_tokens": 10, **settings}, parameters)
    return sent[0]


async def test_a_tool_run_leaves_the_endpoint_a_breakpoint_of_its_own() -> None:
    settings = ModelSettings(**PROMPT_CACHE)
    direct = _breakpoints(await _send(AnthropicModel, settings))
    assert len(direct) == 4, "the run asks for every breakpoint Anthropic allows"

    through_gateway = _breakpoints(await _send(GatewayAnthropicModel, settings))
    assert len(through_gateway) == GATEWAY_CACHE_POINTS
    # The repeated prefix keeps its breakpoints; the conversation gives up its oldest.
    assert [p for p in direct if not p.startswith("messages")] == [
        p for p in through_gateway if not p.startswith("messages")
    ]
    assert direct[-1] == through_gateway[-1]


async def test_the_breakpoint_anthropic_places_itself_counts_against_the_endpoints_three() -> None:
    body = await _send(GatewayAnthropicModel, AnthropicModelSettings(anthropic_cache=True))
    assert len(_breakpoints(body)) <= GATEWAY_CACHE_POINTS


async def test_a_request_within_the_endpoints_budget_is_sent_as_asked() -> None:
    settings = ModelSettings(cache={"messages": False})
    direct = _breakpoints(await _send(AnthropicModel, settings))
    assert len(direct) <= GATEWAY_CACHE_POINTS
    assert _breakpoints(await _send(GatewayAnthropicModel, settings)) == direct


def test_a_custom_anthropic_endpoint_runs_on_the_model_that_leaves_it_a_breakpoint() -> None:
    credential = ResolvedCredential(
        provider="anthropic_compatible",
        secret=ApiKeySecret(api_key="sk-test-abcd1234"),
        base_url="https://models.example",
    )
    model = build_model(credential, "claude-haiku-5-5")
    assert type(model) is GatewayAnthropicModel
    assert str(model.base_url).rstrip("/") == "https://models.example"


def test_anthropics_own_api_keeps_all_four() -> None:
    credential = ResolvedCredential(
        provider="anthropic", secret=ApiKeySecret(api_key="sk-ant-test-abcd1234")
    )
    assert type(build_model(credential, "claude-haiku-5-5")) is AnthropicModel


def test_a_traced_request_reports_the_breakpoints_asked_for_and_the_ones_sent() -> None:
    """Tracing records both, so a trace shows the one given up to the endpoint."""
    cached = {"type": "ephemeral"}
    system: list[Any] = [{"type": "text", "text": "Instructions", "cache_control": cached}]
    tools: list[Any] = [{"name": "search", "input_schema": {}, "cache_control": cached}]
    messages: list[Any] = [
        {"role": "user", "content": [{"type": "text", "text": "a", "cache_control": cached}]},
        {"role": "user", "content": [{"type": "text", "text": "b", "cache_control": cached}]},
    ]
    reported = GatewayAnthropicModel._limit_cache_points(
        system, messages, tools, return_breakpoints=True
    )
    assert reported == (
        ["system[0]", "tools[0]", "messages[0].content[0]", "messages[1].content[0]"],
        ["system[0]", "tools[0]", "messages[1].content[0]"],
    )
