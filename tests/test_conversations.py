"""The per-session message log survives a write cut short, and placeholder titles get replaced."""

from __future__ import annotations

from cogniwork.conversations import ConversationStore
from cogniwork.sessions import SessionRecord


def _record(*texts: str, title: str | None = None) -> SessionRecord:
    return SessionRecord(
        session_id="s1",
        workspace="",
        model="m",
        mode="interactive",
        messages=[{"role": "user", "content": t} for t in texts],
        title=title,
    )


def _texts(store: ConversationStore) -> list[str]:
    return [m["content"] for m in store.load("s1").messages]


def test_truncated_line_is_dropped_backed_up_and_nothing_else_is_lost(tmp_path):
    store = ConversationStore(tmp_path)
    store.save(_record("one", "two"))
    log = store._file("s1")
    broken = log.read_text(encoding="utf-8") + '{"role": "user", "conte'
    log.write_text(broken, encoding="utf-8")

    assert _texts(store) == ["one", "two"]
    backups = list(log.parent.glob("*.corrupt-*"))
    assert [b.read_text(encoding="utf-8") for b in backups] == [broken]

    store.save(_record("one", "two", "three"))
    assert _texts(store) == ["one", "two", "three"]


def test_first_real_message_replaces_the_placeholder_title(tmp_path):
    store = ConversationStore(tmp_path)
    store.save(_record())
    assert store.load("s1").title == "New session"
    store.save(_record("Plan the launch"))
    assert store.load("s1").title == "Plan the launch"
    store.save(_record("Plan the launch", "more", title="something else"))
    assert store.load("s1").title == "Plan the launch"


def test_manual_rename_to_the_placeholder_is_kept(tmp_path):
    store = ConversationStore(tmp_path)
    store.save(_record())
    store.rename("s1", "New session")
    store.save(_record("hello"))
    assert store.load("s1").title == "New session"
