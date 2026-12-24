"""Vault's vector literals: an empty vector is SQL NULL (ADR 0030), any other must be 1024-d."""

from __future__ import annotations

import pytest

from utinix.vault.internal import chunks, retrieval

# Private helpers, tested directly: they decide what reaches the SQL.
query_vector = retrieval._vector_literal  # pyright: ignore[reportPrivateUsage] - unit under test
chunk_vector = chunks._vector  # pyright: ignore[reportPrivateUsage] - unit under test


def test_empty_query_vector_is_null_so_only_the_lexical_leg_runs() -> None:
    assert query_vector(()) is None
    assert (query_vector([0.5] * 1024) or "").startswith("[0.5,")


def test_wrong_size_query_vector_still_raises() -> None:
    with pytest.raises(ValueError, match="1024"):
        query_vector([1.0, 2.0])


def test_chunk_without_embedding_is_stored_null() -> None:
    assert chunk_vector(()) is None
    assert chunk_vector([1.0, 0.0]) == "[1.0,0.0]"
