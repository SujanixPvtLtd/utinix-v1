"""The API adapter ``VaultArtifactWriter``: translates Vault's typed storage errors into
Weave's ``PortFailure`` so the FSM sees one language from every port (ADR 0029 step 4,
Lourdu's #549 review)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID, uuid4

import pytest

from utinix.api.wiring import VaultArtifactWriter
from utinix.vault.ports import (
    ArtifactPage,
    ArtifactStoreUnavailable,
    ArtifactVersion,
    NewArtifact,
    Requester,
    StoredArtifact,
)
from utinix.weave.ports import PortFailure

pytestmark = pytest.mark.asyncio


@dataclass
class _RaisingRepo:
    """Minimal ``ArtifactRepository`` stand-in that raises a configured error on ``create``.

    The other methods are unused by the writer; they exist so the Protocol accepts us.
    """

    error: Exception

    async def create(self, who: Requester, new: NewArtifact) -> StoredArtifact:
        del who, new
        raise self.error

    async def get(
        self,
        who: Requester,
        artifact_id: UUID,
        *,
        with_body_version: int | None = None,
    ) -> StoredArtifact | None:
        del who, artifact_id, with_body_version
        return None

    async def get_version(
        self,
        who: Requester,
        artifact_id: UUID,
        version: int,
        *,
        with_body: bool = False,
    ) -> ArtifactVersion | None:
        del who, artifact_id, version, with_body
        return None

    async def list_versions(self, who: Requester, artifact_id: UUID) -> list[ArtifactVersion]:
        del who, artifact_id
        return []

    async def list_mine(
        self,
        who: Requester,
        *,
        limit: int = 50,
        cursor: str | None = None,
        artifact_type: str | None = None,
        q: str | None = None,
    ) -> ArtifactPage:
        del who, limit, cursor, artifact_type, q
        return ArtifactPage(items=(), cursor=None)


@dataclass
class _OkRepo:
    """Minimal repo that returns a canned ``StoredArtifact`` on ``create``."""

    id: UUID
    now: datetime

    async def create(self, who: Requester, new: NewArtifact) -> StoredArtifact:
        del who
        return StoredArtifact(
            id=self.id,
            chat_id=new.chat_id,
            message_id=new.message_id,
            type=new.type,
            title=new.title,
            current_version=1,
            created_at=self.now,
            updated_at=self.now,
        )

    async def get(
        self,
        who: Requester,
        artifact_id: UUID,
        *,
        with_body_version: int | None = None,
    ) -> StoredArtifact | None:
        del who, artifact_id, with_body_version
        return None

    async def get_version(
        self,
        who: Requester,
        artifact_id: UUID,
        version: int,
        *,
        with_body: bool = False,
    ) -> ArtifactVersion | None:
        del who, artifact_id, version, with_body
        return None

    async def list_versions(self, who: Requester, artifact_id: UUID) -> list[ArtifactVersion]:
        del who, artifact_id
        return []

    async def list_mine(
        self,
        who: Requester,
        *,
        limit: int = 50,
        cursor: str | None = None,
        artifact_type: str | None = None,
        q: str | None = None,
    ) -> ArtifactPage:
        del who, limit, cursor, artifact_type, q
        return ArtifactPage(items=(), cursor=None)


def _requester() -> Requester:
    return Requester(org_id=uuid4(), user_id=uuid4())


def _writer(error: Exception) -> VaultArtifactWriter:
    return VaultArtifactWriter(repo=_RaisingRepo(error=error), requester=_requester())


async def test_storage_outage_maps_to_port_failure() -> None:
    """A SQLAlchemy error inside the repo is already translated to
    ``ArtifactStoreUnavailable`` by Vault (walls forbid the driver outside Vault). The
    adapter turns that into a ``PortFailure(artifact_unavailable)`` so Weave's FSM catches
    one kind of exception from every port."""
    writer = _writer(ArtifactStoreUnavailable("OperationalError"))

    with pytest.raises(PortFailure) as caught:
        await writer.store(
            chat_id=uuid4(),
            message_id=uuid4(),
            type="Document",
            title="a title",
            body="a body",
            citations=(),
        )

    assert caught.value.code == "artifact_unavailable"
    assert caught.value.refusal_type is None


async def test_bad_body_maps_to_artifact_invalid() -> None:
    """A ``ValueError`` from ``check_new_artifact`` (empty body, NUL, oversize) is now a
    bounded port failure so a bad draft from the model never kills the answer (Lourdu's
    #549 non-blocking)."""
    writer = _writer(ValueError("artifact body must not be empty"))

    with pytest.raises(PortFailure) as caught:
        await writer.store(
            chat_id=uuid4(),
            message_id=uuid4(),
            type="Document",
            title="a title",
            body="a body",
            citations=(),
        )

    assert caught.value.code == "artifact_invalid"


async def test_lookup_error_bubbles_through() -> None:
    """``LookupError`` (chat not this user's) stays distinct so the operator can tell a
    bad request from an outage. The FSM catches it separately."""
    writer = _writer(LookupError("chat not found for this user"))

    with pytest.raises(LookupError):
        await writer.store(
            chat_id=uuid4(),
            message_id=uuid4(),
            type="Document",
            title="a title",
            body="a body",
            citations=(),
        )


async def test_happy_path_returns_the_id() -> None:
    """Sanity: when the repo succeeds, the writer returns its id."""
    expected = uuid4()
    writer = VaultArtifactWriter(
        repo=_OkRepo(id=expected, now=datetime.now(UTC)),
        requester=_requester(),
    )

    got = await writer.store(
        chat_id=uuid4(),
        message_id=uuid4(),
        type="Document",
        title="a title",
        body="a body",
        citations=(),
    )

    assert got == expected
