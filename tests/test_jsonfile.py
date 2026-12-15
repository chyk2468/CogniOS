"""Crash-safe JSON state files and the stores built on them."""

from __future__ import annotations

import json
from datetime import timedelta

import pytest

from cogniwork import jsonfile
from cogniwork.inbox import InboxStore
from cogniwork.jsonfile import read_json_object, write_text_atomic
from cogniwork.secrets import SecretStore
from cogniwork.selfwake import WakeStore, _now
from cogniwork.server.manager import SessionManager


def test_failed_write_keeps_the_previous_file(tmp_path, monkeypatch):
    path = tmp_path / "prefs.json"
    write_text_atomic(path, '{"a": 1}')

    def boom(*_args):
        raise OSError("disk full")

    monkeypatch.setattr(jsonfile, "replace_file", boom)
    with pytest.raises(OSError):
        write_text_atomic(path, '{"a": 2}')
    assert json.loads(path.read_text(encoding="utf-8")) == {"a": 1}
    assert [p.name for p in tmp_path.iterdir()] == ["prefs.json"]  # no temp litter


@pytest.mark.parametrize("damage", [b'{"a": ', b"[1, 2]", b"\xff\xfe\x00bad"])
def test_damaged_file_is_set_aside_not_lost(tmp_path, damage):
    path = tmp_path / "state.json"
    path.write_bytes(damage)
    assert read_json_object(path) == {}
    assert not path.exists()
    (backup,) = tmp_path.glob("state.json.corrupt-*")
    assert backup.read_bytes() == damage


def test_server_starts_with_every_store_damaged(tmp_path):
    names = (
        "prefs inbox inbox_routing unattended wakes subscriptions channels mention_threads "
        "parked people persona_connections session_connections session_skills unrouted "
        "personas memory-settings"
    ).split()
    for name in names:
        (tmp_path / f"{name}.json").write_text('{"truncated', encoding="utf-8")
    mgr = SessionManager(workspace=tmp_path, data_dir=tmp_path)
    assert mgr.inbox.list() == []
    assert mgr.get_settings()


def test_rows_from_another_version_are_tolerated(tmp_path):
    path = tmp_path / "inbox.json"
    store = InboxStore(path)
    item = store.add_approval("s1", "Run it?")
    data = json.loads(path.read_text(encoding="utf-8"))
    data["items"][0]["field_from_the_future"] = True
    data["items"].append({"nonsense": 1})
    path.write_text(json.dumps(data), encoding="utf-8")
    assert [i.id for i in InboxStore(path).list()] == [item.id]


def test_saving_a_secret_over_a_damaged_store_keeps_the_original(tmp_path):
    path = tmp_path / "secrets.json"
    path.write_text('{"provider:openai": {"api_key": "placeholder"},', encoding="utf-8")
    SecretStore(path).put("provider:groq", {"api_key": "other"})
    (backup,) = tmp_path.glob("secrets.json.corrupt-*")
    assert "provider:openai" in backup.read_text(encoding="utf-8")


def test_wake_store_survives_a_damaged_file(tmp_path):
    path = tmp_path / "wakes.json"
    path.write_text("{", encoding="utf-8")
    store = WakeStore(path)
    store.add_timer("s1", _now() + timedelta(hours=1))
    assert len(WakeStore(path).pending("s1")) == 1
