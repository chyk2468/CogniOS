"""Self-wake — tools that let a long-running agent suspend and be re-invoked on a trigger.

Converts an always-on agent into suspend/resume (event-driven, ~zero idle cost): the session
sleeps and the runtime re-invokes it when a wake is due. Two triggers here: a **timer**
(`sleep_for` / `sleep_until`) and **on-completion** (`wake_on` a backgrounded job). This module
owns the wake records + the due/complete logic; the server's wake loop
(``SessionManager.run_wake_scheduler``) calls ``claim_due()`` and resumes the sessions.
"""

from __future__ import annotations

import json
import threading
import uuid
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .jsonfile import load_rows, read_json_object, write_text_atomic

KIND_TIMER = "timer"
KIND_COMPLETION = "completion"
KIND_EVENT = "event"  # wake when a named connector/webhook event fires (Phase 3)

STATE_PENDING = "pending"
STATE_DUE = "due"
STATE_FIRED = "fired"


def _now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class Wake:
    id: str
    session_id: str
    kind: str
    state: str = STATE_PENDING
    fire_at: str | None = None  # ISO, for timer wakes
    job_id: str | None = None  # for completion wakes
    event_key: str | None = None  # for on-event wakes
    note: str = ""
    created_at: str = field(default_factory=lambda: _now().isoformat())


class WakeStore:
    def __init__(self, path: str | Path | None = None) -> None:
        self.path = Path(path) if path else None
        self._lock = threading.Lock()
        self._wakes: dict[str, Wake] = {}
        if self.path and self.path.is_file():
            for w in load_rows(Wake, read_json_object(self.path).get("wakes")):
                self._wakes[w.id] = w

    def _save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        write_text_atomic(
            self.path,
            json.dumps({"wakes": [asdict(w) for w in self._wakes.values()]}, indent=2),
            encoding="utf-8",
        )

    def add_timer(self, session_id: str, fire_at: datetime, *, note: str = "") -> Wake:
        w = Wake(
            uuid.uuid4().hex,
            session_id,
            KIND_TIMER,
            fire_at=fire_at.isoformat(),
            note=note,
        )
        with self._lock:
            self._wakes[w.id] = w
            self._save()
        return w

    def add_completion(self, session_id: str, job_id: str, *, note: str = "") -> Wake:
        w = Wake(
            uuid.uuid4().hex, session_id, KIND_COMPLETION, job_id=job_id, note=note
        )
        with self._lock:
            self._wakes[w.id] = w
            self._save()
        return w

    def add_event(self, session_id: str, event_key: str, *, note: str = "") -> Wake:
        w = Wake(
            uuid.uuid4().hex, session_id, KIND_EVENT, event_key=event_key, note=note
        )
        with self._lock:
            self._wakes[w.id] = w
            self._save()
        return w

    def due(self, now: datetime | None = None) -> list[Wake]:
        """Timer wakes whose fire time has passed, plus completion/event wakes marked due."""
        now = now or _now()
        out = []
        for w in list(self._wakes.values()):
            if w.state != STATE_PENDING and w.state != STATE_DUE:
                continue
            if (
                w.kind == KIND_TIMER and _timer_elapsed(w.fire_at, now)
            ) or w.kind in (KIND_COMPLETION, KIND_EVENT) and w.state == STATE_DUE:
                out.append(w)
        return out

    def claim_due(self, now: datetime | None = None) -> list[Wake]:
        """Take every due wake, marking each fired in the same step. A resumed turn can run
        far longer than a scheduler tick, so the claim has to precede the delivery or the
        next tick would deliver the same wake again."""
        with self._lock:
            claimed = self.due(now)
            for w in claimed:
                w.state = STATE_FIRED
            if claimed:
                self._prune_fired()
                self._save()
        return claimed

    def _prune_fired(self, keep: int = 200) -> None:
        fired = [w.id for w in self._wakes.values() if w.state == STATE_FIRED]
        for wake_id in fired[:-keep]:
            del self._wakes[wake_id]

    def remove_session(self, session_id: str) -> None:
        """Drop a deleted session's wakes, so none of them can bring it back."""
        with self._lock:
            kept = {i: w for i, w in self._wakes.items() if w.session_id != session_id}
            if len(kept) != len(self._wakes):
                self._wakes = kept
                self._save()

    def complete_job(self, job_id: str, session_id: str | None = None) -> list[Wake]:
        """Mark completion wakes for ``job_id`` as due (the job exited). Returns them.
        Job ids are only unique within a session (``bg-1``), so the server passes one."""
        return self._mark_due(
            lambda w: w.kind == KIND_COMPLETION
            and w.job_id == job_id
            and (session_id is None or w.session_id == session_id)
        )

    def fire_event(self, event_key: str) -> list[Wake]:
        """Mark on-event wakes for ``event_key`` as due (a connector/webhook fired). Returns them."""
        return self._mark_due(
            lambda w: w.kind == KIND_EVENT and w.event_key == event_key
        )

    def _mark_due(self, pred) -> list[Wake]:
        fired = []
        with self._lock:
            for w in self._wakes.values():
                if w.state == STATE_PENDING and pred(w):
                    w.state = STATE_DUE
                    fired.append(w)
            if fired:
                self._save()
        return fired

    def mark_fired(self, wake_id: str) -> None:
        with self._lock:
            w = self._wakes.get(wake_id)
            if w is not None:
                w.state = STATE_FIRED
                self._save()

    def pending(self, session_id: str | None = None) -> list[Wake]:
        return [
            w
            for w in list(self._wakes.values())
            if w.state != STATE_FIRED
            and (session_id is None or w.session_id == session_id)
        ]


def _timer_elapsed(fire_at: str | None, now: datetime) -> bool:
    try:
        when = datetime.fromisoformat(fire_at or "")
    except ValueError:
        return False
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    return when <= now


def selfwake_tools(store: WakeStore, session_id: str) -> list:
    """Tools an agent calls to schedule its own resumption."""

    def sleep_for(seconds: int, note: str = "") -> dict:
        """Suspend and wake this session after `seconds`. Use for polling/waiting without
        burning context while idle."""
        w = store.add_timer(
            session_id, _now() + timedelta(seconds=int(seconds)), note=note
        )
        return {"ok": True, "wake_id": w.id, "fire_at": w.fire_at}

    def sleep_until(when_iso: str, note: str = "") -> dict:
        """Suspend and wake this session at an ISO-8601 timestamp."""
        # Python 3.10's fromisoformat rejects the common trailing "Z".
        when = datetime.fromisoformat(when_iso.strip().replace("Z", "+00:00"))
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        w = store.add_timer(session_id, when, note=note)
        return {"ok": True, "wake_id": w.id, "fire_at": w.fire_at}

    def wake_on(job_id: str, note: str = "") -> dict:
        """Suspend and wake this session when a backgrounded job (`job_id`) completes."""
        w = store.add_completion(session_id, job_id, note=note)
        return {"ok": True, "wake_id": w.id, "job_id": job_id}

    def wake_on_event(event_key: str, note: str = "") -> dict:
        """Suspend and wake this session when a messaging event (`event_key`) fires. Keys:
        a platform name ("slack", "telegram") for any authorized message on it, or
        "platform:chat_id" for a message in one channel or chat."""
        w = store.add_event(session_id, event_key, note=note)
        return {"ok": True, "wake_id": w.id, "event_key": event_key}

    return [sleep_for, sleep_until, wake_on, wake_on_event]
