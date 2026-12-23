# 0027. Files in a private local folder, not SeaweedFS

- Status: Proposed
- Date: 2026-12-23
- Owner: Vault (Indra)
- Reviewers: Bedrock (Lourdu Raju), Lens (Narashimha), Shield + Proof (Kartick), leads
- Replaces: the storage engine in [ADR 0014](0014-object-storage-for-files-and-artifacts.md)

## Context

ADR 0014 chose SeaweedFS (S3 API) for uploaded files and artifacts, and Vault shipped an
`S3ObjectStore` next to the folder-based `LocalObjectStore` (#141, #144). The team has decided
not to run SeaweedFS: it is one more server to deploy, secure, back up and monitor on every
customer site, for features (Object Lock, presigned links, multi-node volumes) that P0 does not
use yet. Every process that touches file bytes (the API, the Lens worker, the scan worker) runs
on the same machine in P0 (ADR 0003).

## Decision

Vault stores file bytes only in a private folder (`LocalObjectStore`, `UTINIX_OBJECT_ROOT`).
The S3 adapter, the boto3 dependency and its tests are removed. A leftover `UTINIX_S3_*`
setting stops start-up instead of being ignored.

What ADR 0014 decided apart from the engine stays as it is:

- the facts about a file live in `storage.stored_object` under row-level security; the bytes
  carry no names or owners and sit under a content-addressed key `sha256/aa/bb/<sha256>`;
- the `ut-*` bucket names stay as labels on each row (quarantine, documents, user files,
  artifacts) and drive the scan and lifecycle rules; all of them share the one folder;
- every upload waits in `ut-quarantine` as `pending` until the ClamAV scan job records a
  verdict; blocked files are never read;
- the folder and every file in it are private to the service account (0700 / 0600).

Downloads are streamed by the API; there are no presigned links (`download_link` returns
`None`).

## Alternatives considered

| Option | Why not |
|---|---|
| Keep SeaweedFS (ADR 0014) | Team decision: not worth another server per site in P0 |
| Files in Postgres `bytea` | WAL and backup bloat; slow restore (as in ADR 0014) |
| Another S3 server (MinIO, Ceph RGW) | MinIO is excluded by ADR 0002; Ceph is far heavier than SeaweedFS |

## Switch trigger

- File bytes must be read on a second machine (P3 HA, a separate worker node): a shared folder
  is not enough, so an object store comes back through a new ADR. The `ObjectStore` port does
  not change, so only a new adapter is needed.
- A customer requires WORM storage for audit evidence (Object Lock), or the folder grows past
  70 % of its disk.

## Consequences

- Easier: nothing extra to deploy; one folder to back up together with the database.
- Harder: no replication, versioning or Object Lock from the store itself. The folder must be on
  an encrypted disk of its own and be in the backup set; `ut-audit-worm` and `ut-backups` from
  ADR 0014 are not provided by Vault.
- Must verify: the API and both workers point at the same `UTINIX_OBJECT_ROOT`; a restore drill
  brings back rows and bytes together; EICAR is still blocked.
