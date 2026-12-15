"""A text-only session model gets image descriptions from the configured vision model."""

from __future__ import annotations

import pytest

from cogniwork.agent import build_engine
from cogniwork.agents.chat import chat_agent
from cogniwork.attachments import build_user_content
from cogniwork.providers import AssistantTurn, ModelCapabilities, ProviderClient

PNG = "data:image/png;base64,iVBORw0KGgo="


class FakeProvider(ProviderClient):
    def __init__(self, fail: bool = False) -> None:
        self.fail = fail
        self.calls: list[tuple[str, list]] = []

    def complete(self, *, model, messages, **kwargs):
        self.calls.append((model, messages))
        if model == "reader":
            if self.fail:
                raise RuntimeError("no such model")
            return AssistantTurn(text="A red bicycle.", finish_reason="stop")
        return AssistantTurn(text="ok", finish_reason="stop")

    def stream(self, *, model, messages, **kwargs):
        yield self.complete(model=model, messages=messages)

    def capabilities(self, model):
        return ModelCapabilities(vision=model == "reader")


async def _run(tmp_path, provider, reader: str, turns: int = 1):
    engine = build_engine(
        agent=chat_agent(), model="text-only", provider=provider, workspace=tmp_path
    )
    engine.vision_model = lambda: reader
    content = build_user_content(
        "What is this?", [{"kind": "image", "name": "a.png", "data_url": PNG}]
    )
    async for _ in engine.run(content):
        pass
    for _ in range(turns - 1):
        async for _ in engine.run("And now?"):
            pass
    return (
        sum(model == "reader" for model, _ in provider.calls),
        str([m for model, m in provider.calls if model == "text-only"][-1]),
    )


@pytest.mark.asyncio
async def test_image_is_described_once_and_sent_as_text(tmp_path):
    reads, sent = await _run(tmp_path, FakeProvider(), "reader", turns=2)
    assert reads == 1
    assert "A red bicycle." in sent
    assert "image_url" not in sent


@pytest.mark.asyncio
@pytest.mark.parametrize("fail, reader, expected", [(True, "reader", 1), (False, "", 0)])
async def test_without_a_description_the_placeholder_is_sent(tmp_path, fail, reader, expected):
    reads, sent = await _run(tmp_path, FakeProvider(fail=fail), reader, turns=2)
    assert reads == expected
    assert "A red bicycle." not in sent
    assert "image_url" not in sent
