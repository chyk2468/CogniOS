"""MCPManager — our own thin async MCP client over the official `mcp` SDK.

Async-native (no `nest_asyncio`, no second event loop): each server runs in a dedicated
asyncio task that opens the transport + `ClientSession`, keeps them alive until shutdown,
then closes them in the *same* task — required because the SDK's transports use anyio cancel
scopes that must be entered and exited on one task. Tool calls are awaited from any task on
the same loop, which is safe.

Tool execution from the (sync) ToolRegistry bridges back here via
`run_coroutine_threadsafe` — see `cogniwork/mcp/tools.py`.
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import AsyncExitStack
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.client.streamable_http import streamablehttp_client

from .config import MCPServerDef

logger = logging.getLogger("cogniwork.mcp")

# Generous enough for a first `npx`/`uvx` run that downloads the server, but bounded: sessions
# wait on this before they open. Interactive sign-ins have their own, longer deadline.
_CONNECT_TIMEOUT = 60.0


class MCPNotConnected(RuntimeError):
    """The named server has no live connection (never connected, dropped, or crashed)."""


class _Conn:
    def __init__(self, session: ClientSession, tools: list[Any]) -> None:
        self.session = session
        self.tools = tools  # list[mcp.types.Tool]
        self.shutdown = asyncio.Event()


class MCPManager:
    """Owns persistent MCP connections keyed by server name; lazy-connects on demand."""

    def __init__(self, secrets: Any = None) -> None:
        self._conns: dict[str, _Conn] = {}
        self._tasks: dict[str, asyncio.Task] = {}
        # One lock per server: a slow or hung server must not block the others.
        self._locks: dict[str, asyncio.Lock] = {}
        # SecretStore for OAuth servers' token persistence (mcp/oauth.py); lazy default
        # so library/CLI construction without secrets keeps working.
        self._secrets = secrets

    async def ensure(self, server: MCPServerDef, *, interactive: bool = False) -> _Conn:
        """Return a live connection for `server`, connecting (once) if needed.

        `interactive=True` (explicit connect actions only) lets an OAuth server run
        the browser sign-in flow; the default refuses it — stored tokens and silent
        refresh still work, but a server that insists on re-authorization raises
        InteractiveAuthRequired instead of hijacking the user's browser.
        """
        async with self._locks.setdefault(server.name, asyncio.Lock()):
            existing = self._conns.get(server.name)
            if existing is not None:
                return existing
            ready: asyncio.Future = asyncio.get_running_loop().create_future()
            task = asyncio.create_task(
                self._serve(server, ready, interactive=interactive)
            )
            self._tasks[server.name] = task
            try:
                # propagates connection errors
                return await asyncio.wait_for(
                    ready, None if interactive else _CONNECT_TIMEOUT
                )
            except asyncio.TimeoutError as exc:
                task.cancel()
                raise TimeoutError(
                    f"MCP server '{server.name}' did not respond within "
                    f"{_CONNECT_TIMEOUT:.0f}s"
                ) from exc
            except asyncio.CancelledError:
                task.cancel()
                raise

    async def tools(self, server: MCPServerDef) -> list[Any]:
        return (await self.ensure(server)).tools

    async def call(
        self, name: str, tool: str, arguments: dict[str, Any] | None
    ) -> Any:
        conn = self._conns.get(name)
        if conn is None:
            raise MCPNotConnected(f"MCP server not connected: {name}")
        try:
            result = await conn.session.call_tool(tool, arguments or {})
        except Exception as exc:
            if _connection_lost(exc):
                # Never retried here: the server may have acted before it died. Dropping the
                # dead connection lets the next call start a fresh one.
                await self.drop(name)
                raise MCPNotConnected(
                    f"MCP server '{name}' disconnected during the call"
                ) from exc
            raise
        return _result_payload(result)

    def connected(self, name: str) -> bool:
        return name in self._conns

    async def drop(self, name: str) -> None:
        """Close one server's connection, if any (its config changed, or it died)."""
        conn = self._conns.pop(name, None)
        task = self._tasks.pop(name, None)
        if conn is not None:
            conn.shutdown.set()
        elif task is not None:
            task.cancel()  # still connecting
        if task is not None:
            await asyncio.wait({task}, timeout=5)
            if not task.done():
                task.cancel()

    async def aclose(self) -> None:
        names = {*self._conns, *self._tasks}
        await asyncio.gather(*(self.drop(name) for name in names))

    # -- per-server lifecycle (one task owns enter+exit) ------------------------
    async def _serve(
        self, server: MCPServerDef, ready: asyncio.Future, *, interactive: bool = False
    ) -> None:
        conn: _Conn | None = None
        try:
            async with AsyncExitStack() as stack:
                if server.transport == "http":
                    if not server.url:
                        raise ValueError(
                            f"MCP server '{server.name}' is http but has no url"
                        )
                    auth = None
                    if server.auth == "oauth":
                        from ..secrets import SecretStore
                        from .oauth import build_auth

                        if self._secrets is None:
                            self._secrets = SecretStore()
                        auth = build_auth(
                            server.name,
                            server.url,
                            self._secrets,
                            interactive=interactive,
                        )
                    read, write, *_ = await stack.enter_async_context(
                        streamablehttp_client(
                            server.url, headers=server.headers or None, auth=auth
                        )
                    )
                else:
                    if not server.command:
                        raise ValueError(
                            f"MCP server '{server.name}' is stdio but has no command"
                        )
                    params = StdioServerParameters(
                        command=server.command,
                        args=server.args,
                        env=server.env or None,
                        cwd=server.cwd,
                    )
                    read, write = await stack.enter_async_context(stdio_client(params))
                session = await stack.enter_async_context(ClientSession(read, write))
                await session.initialize()
                listed = await session.list_tools()
                conn = _Conn(session, list(listed.tools))
                if ready.done():
                    return  # the caller gave up waiting
                self._conns[server.name] = conn
                ready.set_result(conn)
                await conn.shutdown.wait()
        except asyncio.CancelledError:
            if not ready.done():
                ready.set_exception(
                    MCPNotConnected(f"connecting to MCP server '{server.name}' was cancelled")
                )
            raise
        except Exception as exc:  # connection / init failure
            if not ready.done():
                ready.set_exception(exc)
            else:
                logger.warning("mcp server %s closed with an error: %s", server.name, exc)
        finally:
            # Only our own entries: a replacement may already be registered under this name.
            if conn is not None and self._conns.get(server.name) is conn:
                del self._conns[server.name]
            if self._tasks.get(server.name) is asyncio.current_task():
                del self._tasks[server.name]


def _connection_lost(exc: Exception) -> bool:
    """Whether a failed call means the transport is gone, not that the tool errored."""
    import anyio
    from mcp.shared.exceptions import McpError

    if isinstance(exc, McpError):
        return getattr(exc.error, "code", None) == -32000  # CONNECTION_CLOSED
    return isinstance(
        exc, (anyio.ClosedResourceError, anyio.BrokenResourceError, anyio.EndOfStream)
    )


def _result_payload(result: Any) -> Any:
    """Flatten a CallToolResult into something the engine can serialize for the model."""
    texts: list[str] = []
    for block in getattr(result, "content", None) or []:
        text = getattr(block, "text", None)
        if text is not None:
            texts.append(text)
        else:  # non-text content (image/resource) — describe it
            texts.append(f"[{getattr(block, 'type', 'content')}]")
    body = "\n".join(texts)
    if getattr(result, "isError", False):
        return {"error": body or "MCP tool error"}
    structured = getattr(result, "structuredContent", None)
    if structured is not None and not body:
        return structured
    return body
