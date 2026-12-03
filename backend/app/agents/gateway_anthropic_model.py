"""Anthropic's model behind a custom endpoint, leaving one cache breakpoint for the endpoint.

Anthropic takes at most four `cache_control` blocks in a request, and Pydantic AI
fills all four: the tool definitions, the instructions and the conversation. A
gateway in front of Anthropic may add a breakpoint of its own - a subscription
router that puts its client's system prompt first, cached, is one - and the
request then reaches Anthropic with five and is refused ("A maximum of 4 blocks
with cache_control may be provided. Found 5."). The refusal came only once a run
called a tool, when the conversation took its breakpoint, so a one-line test
answered and the agent's first real question failed.

A custom Anthropic-compatible endpoint is therefore sent at most three. The one
given up is the oldest in the conversation; the tool definitions and the stable
instructions keep theirs, and the conversation is still cached at its end.
"""

from typing import Any, cast

from anthropic.types.beta import BetaMessageParam, BetaTextBlockParam, BetaToolUnionParam
from pydantic_ai.models.anthropic import AnthropicModel

GATEWAY_CACHE_POINTS = 3
"""Breakpoints a custom endpoint is sent: Anthropic's four, less one left for the endpoint."""


class GatewayAnthropicModel(AnthropicModel):
    """An Anthropic model that leaves a cache breakpoint for the endpoint it is sent through."""

    @staticmethod
    def _limit_cache_points(
        system_prompt: str | list[BetaTextBlockParam],
        anthropic_messages: list[BetaMessageParam],
        tools: list[BetaToolUnionParam],
        *,
        automatic_caching: bool = False,
        return_breakpoints: bool = False,
    ) -> tuple[list[str], list[str]] | None:
        requested = (
            AnthropicModel._cache_breakpoints(
                system_prompt, anthropic_messages, tools, automatic_caching=automatic_caching
            )
            if return_breakpoints
            else None
        )
        AnthropicModel._limit_cache_points(
            system_prompt, anthropic_messages, tools, automatic_caching=automatic_caching
        )
        budget = GATEWAY_CACHE_POINTS - (1 if automatic_caching else 0)
        _drop_oldest_message_points(anthropic_messages, system_prompt, tools, budget=budget)
        if not requested:
            return None
        return requested, AnthropicModel._cache_breakpoints(
            system_prompt, anthropic_messages, tools, automatic_caching=automatic_caching
        )


def _drop_oldest_message_points(
    anthropic_messages: list[BetaMessageParam],
    system_prompt: str | list[BetaTextBlockParam],
    tools: list[BetaToolUnionParam],
    *,
    budget: int,
) -> None:
    """Remove the conversation's oldest breakpoints until the request has `budget` at most.

    Only the conversation's are removed: the tool definitions and the instructions are
    the prefix every request of a run repeats, and the most valuable to keep cached.
    """
    system_blocks = system_prompt if isinstance(system_prompt, list) else []
    fixed = sum("cache_control" in block for block in system_blocks)
    fixed += sum("cache_control" in tool for tool in tools)
    message_points = [
        cast(dict[str, Any], block)
        for message in anthropic_messages
        if not isinstance(message["content"], str)
        for block in message["content"]
        if isinstance(block, dict) and "cache_control" in block
    ]
    excess = fixed + len(message_points) - budget
    for block in message_points[: max(excess, 0)]:
        del block["cache_control"]
