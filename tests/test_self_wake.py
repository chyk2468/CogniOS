"""Phase 2 gate — self-wake: timer + on-completion wake records and the tools."""

from __future__ import annotations

import asyncio
import sys
import time
from datetime import datetime, timedelta, timezone

from cogniwork.providers import AssistantTurn, ModelCapabilities, ProviderClient
from cogniwork.server.manager import SessionManager
from cogniwork.selfwake import WakeStore, selfwake_tools


def _now():
    return datetime.now(timezone.utc)


def test_timer_due_only_after_fire_time(tmp_path):
    store = WakeStore(tmp_path / "wakes.json")
    soon = store.add_timer("s1", _now() + timedelta(seconds=60))
    past = store.add_timer("s1", _now() - timedelta(seconds=1))
    due_ids = {w.id for w in store.due()}
    assert past.id in due_ids and soon.id not in due_ids


def test_completion_due_only_after_job_completes(tmp_path):
    store = WakeStore(tmp_path / "wakes.json")
    w = store.add_completion("s1", job_id="job-42")
    assert w.id not in {x.id for x in store.due()}  # not yet
    marked = store.complete_job("job-42")
    assert [x.id for x in marked] == [w.id]
    assert w.id in {x.id for x in store.due()}  # now due


def test_mark_fired_removes_from_due(tmp_path):
    store = WakeStore(tmp_path / "wakes.json")
    w = store.add_timer("s1", _now() - timedelta(seconds=1))
    store.mark_fired(w.id)
    assert w.id not in {x.id for x in store.due()}
    assert w.id not in {x.id for x in store.pending("s1")}


def test_persistence(tmp_path):
    store = WakeStore(tmp_path / "wakes.json")
    w = store.add_completion("s1", "job-1")
    reloaded = WakeStore(tmp_path / "wakes.json")
    assert any(x.id == w.id for x in reloaded.pending("s1"))


def test_event_due_only_after_event_fires(tmp_path):
    store = WakeStore(tmp_path / "wakes.json")
    w = store.add_event("s1", event_key="pr-opened")
    assert w.id not in {x.id for x in store.due()}
    marked = store.fire_event("pr-opened")
    assert [x.id for x in marked] == [w.id]
    assert w.id in {x.id for x in store.due()}


def test_selfwake_tools(tmp_path):
    store = WakeStore(tmp_path / "wakes.json")
    sleep_for, sleep_until, wake_on, wake_on_event = selfwake_tools(store, "s1")

    assert sleep_for(30)["ok"]
    assert wake_on("job-9")["job_id"] == "job-9"
    assert sleep_until((_now() + timedelta(minutes=5)).isoformat())["fire_at"]
    assert wake_on_event("alert-fired")["event_key"] == "alert-fired"

    pend = store.pending("s1")
    assert len(pend) == 4
    assert {w.kind for w in pend} == {"timer", "completion", "event"}


# -- the wake loop, end to end through the manager ------------------------------


class _Scripted(ProviderClient):
    def __init__(self, *turns, delay=0.0):
        self.turns, self.delay, self.calls = list(turns), delay, 0

    def complete(self, *, model, messages, tools=None, **settings):
        self.calls += 1
        time.sleep(self.delay)
        return self.turns.pop(0) if self.turns else AssistantTurn(text="done")

    def capabilities(self, model):
        return ModelCapabilities()


def _manager(tmp_path, provider):
    return SessionManager(workspace=tmp_path, provider=provider)


async def _until(predicate, timeout=10.0):
    deadline = time.monotonic() + timeout
    while not predicate():
        assert time.monotonic() < deadline, "condition never became true"
        await asyncio.sleep(0.02)


def _user_texts(mgr, sid):
    record = mgr.session_store.load(sid)
    return [m["content"] for m in record.messages if m["role"] == "user"] if record else []


def test_scheduler_resumes_a_sleeping_session_exactly_once(tmp_path):
    # The resumed turn outlasts many ticks: it must not be delivered again meanwhile.
    mgr = _manager(tmp_path, _Scripted(delay=0.3))

    async def scenario():
        engine = mgr.get_engine("s1", agent="cogniwork", workspace=str(tmp_path))
        mgr.save("s1", engine)
        loop = asyncio.create_task(mgr.run_wake_scheduler(interval=0.02))
        mgr.wakes.add_timer("s1", _now() + timedelta(seconds=0.1), note="check the build")
        await _until(lambda: _user_texts(mgr, "s1") and not mgr.is_running("s1"))
        await asyncio.sleep(0.2)
        loop.cancel()
        await mgr.aclose()

    asyncio.run(scenario())
    (text,) = _user_texts(mgr, "s1")
    assert "check the build" in text
    assert mgr.wakes.pending() == []


def test_scheduler_wakes_when_the_background_job_exits(tmp_path):
    mgr = _manager(tmp_path, _Scripted())

    async def scenario():
        engine = mgr.get_engine("s1", agent="code", workspace=str(tmp_path))
        mgr.save("s1", engine)
        job = engine.executor.run_background(
            "Start-Sleep 1" if sys.platform == "win32" else "sleep 1"
        )["task_id"]
        mgr.wakes.add_completion("s1", job)
        assert await mgr.resume_due_wakes() == 0  # still running
        await _until(lambda: not engine.executor.background_running(job))
        assert await mgr.resume_due_wakes() == 1
        await mgr.aclose()

    asyncio.run(scenario())
    assert "has completed" in _user_texts(mgr, "s1")[0]


def test_job_ids_do_not_wake_another_session():
    store = WakeStore()
    store.add_completion("s1", "bg-1")
    other = store.add_completion("s2", "bg-1")
    store.complete_job("bg-1", "s1")
    assert [w.id for w in store.pending("s2") if w.state == "pending"] == [other.id]


def test_deleting_a_session_cancels_its_wakes(tmp_path):
    mgr = _manager(tmp_path, _Scripted())

    async def scenario():
        engine = mgr.get_engine("s1", agent="cogniwork", workspace=str(tmp_path))
        mgr.save("s1", engine)
        mgr.wakes.add_timer("s1", _now())
        mgr.delete_session("s1")
        assert await mgr.resume_due_wakes() == 0

    asyncio.run(scenario())
    assert mgr.session_store.load("s1") is None


def test_deleting_a_running_session_does_not_bring_it_back(tmp_path):
    mgr = _manager(tmp_path, _Scripted(delay=0.3))

    async def scenario():
        engine = mgr.get_engine("s1", agent="cogniwork", workspace=str(tmp_path))
        mgr.save("s1", engine)
        turn = mgr.spawn(mgr.deliver_to_session("s1", "hello"))
        await _until(lambda: mgr.is_running("s1"))
        assert mgr.delete_session("s1")["ok"]
        await turn

    asyncio.run(scenario())
    assert mgr.session_store.load("s1") is None
    assert not mgr.is_running("s1")
