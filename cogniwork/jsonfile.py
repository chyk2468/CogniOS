"""Crash-safe JSON state files.

Every small store (prefs, inbox, wakes, subscriptions, ...) shares the same two needs:

- a write interrupted by a crash or power loss must not leave a truncated file, and
- a file that is already damaged must neither stop the server from starting nor be
  silently overwritten with empty state by the next save.
"""

from __future__ import annotations

import json
import logging
import os
import threading
import time
from dataclasses import fields
from pathlib import Path
from typing import Any

logger = logging.getLogger("cogniwork.jsonfile")


def write_text_atomic(path: str | Path, text: str, *, encoding: str = "utf-8") -> None:
    """Write `text` to a sibling temp file, then swap it into place."""
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(f"{target.name}.{os.getpid()}-{threading.get_ident()}.tmp")
    try:
        tmp.write_text(text, encoding=encoding)
        replace_file(tmp, target)
    except BaseException:
        tmp.unlink(missing_ok=True)
        raise


def replace_file(source: Path, target: Path) -> None:
    """`os.replace` that rides out brief Windows sharing violations (antivirus, indexer,
    a concurrent reader), which surface as PermissionError."""
    for attempt in range(6):
        try:
            os.replace(source, target)
            return
        except PermissionError:
            if attempt == 5:
                raise
            time.sleep(0.02 * (attempt + 1))


def read_json_object(path: str | Path) -> dict[str, Any]:
    """The JSON object stored at `path`; `{}` when absent or unreadable.

    A damaged file is moved aside to `<name>.corrupt-<timestamp>` so its contents stay
    recoverable instead of being lost to the next save."""
    target = Path(path)
    try:
        text = target.read_text(encoding="utf-8")
    except OSError:
        return {}
    except UnicodeDecodeError:
        text = None
    if text is not None:
        try:
            data = json.loads(text)
        except ValueError:
            data = None
        if isinstance(data, dict):
            return data
    backup = target.with_name(f"{target.name}.corrupt-{int(time.time())}")
    try:
        replace_file(target, backup)
        logger.warning("%s was unreadable; moved it to %s", target.name, backup.name)
    except OSError as exc:
        logger.warning("%s is unreadable and could not be moved: %s", target.name, exc)
    return {}


def load_rows(cls: type, rows: Any) -> list[Any]:
    """Build dataclass instances from persisted dicts. Unknown keys (a newer or older
    version wrote the file) are ignored and malformed rows skipped."""
    names = {f.name for f in fields(cls)}
    out = []
    for raw in rows if isinstance(rows, list) else []:
        if not isinstance(raw, dict):
            continue
        try:
            out.append(cls(**{k: v for k, v in raw.items() if k in names}))
        except TypeError:
            logger.warning("skipped a malformed %s row", cls.__name__)
    return out
