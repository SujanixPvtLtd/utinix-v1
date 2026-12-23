"""ADR 0027: Vault stores file bytes only in a private folder; S3 settings are refused."""

from __future__ import annotations

import uuid
from pathlib import Path

import pytest

from utinix.vault import api as vault
from utinix.vault.internal.objects import _FolderBytes  # pyright: ignore[reportPrivateUsage] - the adapter under test

URL = "postgresql+psycopg://nobody:nothing@127.0.0.1:9/utinix"  # never connected here


def test_the_store_is_the_folder_it_is_given(tmp_path: Path) -> None:
    store = vault.create_object_store_from_env(vault.create_engine(URL), uuid.uuid4(), {}, tmp_path)
    assert type(store).__name__ == "LocalObjectStore"
    assert tmp_path.is_dir()


def test_a_leftover_s3_setting_stops_start_up(tmp_path: Path) -> None:
    env = {"UTINIX_S3_ENDPOINT": "http://127.0.0.1:8333", "UTINIX_S3_ACCESS_KEY": "k"}
    with pytest.raises(ValueError, match="ADR 0027") as refused:
        vault.create_object_store_from_env(vault.create_engine(URL), uuid.uuid4(), env, tmp_path)
    assert "UTINIX_S3_ACCESS_KEY" in str(refused.value)
    assert "http://" not in str(refused.value), "names the settings, never their values"


@pytest.mark.parametrize(
    "key",
    [
        "../outside",
        "sha256/aa/bb/../../../../etc/passwd",
        "/etc/passwd",
        "C:/Windows/win.ini",
        "sha256/AA/bb/" + "a" * 64,
        "sha256/aa/bb/" + "a" * 63,
    ],
)
async def test_only_a_content_address_is_a_path_in_the_folder(tmp_path: Path, key: str) -> None:
    folder = _FolderBytes(tmp_path / "objects")
    with pytest.raises(ValueError, match="escapes"):
        await folder.read("ut-quarantine", key, 1)
    good = "sha256/ab/cd/" + "ab" * 32
    await folder.write("ut-quarantine", good, b"x")
    assert await folder.read("ut-documents", good, 1) == b"x"  # one folder for every bucket
