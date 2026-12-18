"""In-memory replay buffer for ``POST /api/v1/chats/{chat_id}/messages`` (#127, #75).

``contracts/sse/events.schema.json`` promises that a stream resumes from ``Last-Event-ID``
using a five-minute buffer. This is that buffer. P0 runs one API process (ADR 0003), so a
process-local map is enough: there is no shared store to keep in sync, and nothing user-facing
is persisted (I-1: frames carry masked text only, I-3: no browser storage).

A buffer is keyed by the verified caller *and* the chat, so a replay can never cross a session
boundary (I-2). A new question clears the key first: replay must never resubmit the question
that was already asked — it only re-sends frames Weave already emitted.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta

_Clock = Callable[[], datetime]


@dataclass(slots=True)
class _Stream:
    frames: list[tuple[int, str]] = field(default_factory=list[tuple[int, str]])
    stored_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class ReplayBuffer:
    """The last SSE stream per ``(user, chat)``, kept for ``ttl`` after its last frame.

    Bounded by ``max_streams`` so a busy process cannot grow without limit; the least recently
    written stream is dropped when the cap is reached. ``clock`` is injectable so unit tests
    can advance time without sleeping (backend/AGENTS.md: no sleep in unit tests).
    """

    def __init__(
        self,
        *,
        ttl: timedelta = timedelta(minutes=5),
        clock: _Clock | None = None,
        max_streams: int = 256,
    ) -> None:
        self._ttl = ttl
        self._clock = clock or (lambda: datetime.now(UTC))
        self._max_streams = max_streams
        self._streams: dict[str, _Stream] = {}

    def clear(self, key: str) -> None:
        """Forget the previous stream before a new question starts on the same chat."""
        self._streams.pop(key, None)

    def store(self, key: str, seq: int, frame: str) -> None:
        """Append one already-rendered SSE frame, tagged with its ``seq``."""
        now = self._clock()
        stream = self._streams.get(key)
        if stream is None or now - stream.stored_at > self._ttl:
            stream = self._streams[key] = _Stream(stored_at=now)
        stream.frames.append((seq, frame))
        stream.stored_at = now
        if len(self._streams) > self._max_streams:
            oldest = min(self._streams, key=lambda k: self._streams[k].stored_at)
            del self._streams[oldest]

    def replay(self, key: str, after_seq: int) -> list[str] | None:
        """Frames with ``seq > after_seq``, or ``None`` when there is no live stream to resume.

        ``None`` and an empty list are deliberately different: an empty list means the caller
        has already seen every frame the server holds, so replaying again would loop forever.
        The API answers 409 for ``None`` and an exhausted stream rather than re-POSTing the
        question (which would ask it twice).
        """
        stream = self._streams.get(key)
        if stream is None:
            return None
        if self._clock() - stream.stored_at > self._ttl:
            del self._streams[key]
            return None
        return [frame for seq, frame in stream.frames if seq > after_seq]
