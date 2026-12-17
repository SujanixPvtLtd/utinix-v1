"""Lens ingestion jobs on the Vault queue: idempotency, collection, family, quarantine

Lens (LN-10) accepts an ingestion over the admin API and a separate worker runs it, so the job
lives in `knowledge.ingestion_job` and both processes share it. Lens needs what the queue did not
hold yet:

- `idempotency_key` + `request_fingerprint`: a replayed POST returns the first job; the same key
  with a different body is refused (the fingerprint is a sha256 of the whole accepted body).
- `collection_id` and `doc_family_id`: where the document goes and which document a new version
  supersedes. `document_id` is now set by the worker when it publishes, so it may be NULL while
  the job waits.
- `quarantined`: a terminal state for a document a human must look at (unsupported, corrupt,
  injection suspected, retries exhausted), with `failure_detail` and `failure_retryable`.
- `source_ext`: the file extension only. A filename routinely carries a name or an identifier
  (I-1, I-6), and the worker needs no more than the extension as a type hint.

`quarantine_ingestion_job` is the worker's exit for those jobs, beside the existing
`complete_ingestion_job` and `fail_ingestion_job`, and under the same lock check.
"""

from __future__ import annotations

from alembic import op

revision: str = "0013_lens_ingestion_jobs"
down_revision: str | None = "0012_partition_maintenance"
branch_labels: str | None = None
depends_on: str | None = None

UPGRADE = """
ALTER TABLE knowledge.ingestion_job
    ALTER COLUMN document_id DROP NOT NULL,
    ADD COLUMN collection_id uuid REFERENCES knowledge.collection (id),
    ADD COLUMN doc_family_id text CHECK (length(doc_family_id) BETWEEN 1 AND 200),
    ADD COLUMN idempotency_key text CHECK (length(idempotency_key) BETWEEN 1 AND 255),
    ADD COLUMN request_fingerprint text CHECK (request_fingerprint ~ '^[0-9a-f]{64}$'),
    ADD COLUMN source_ext text CHECK (source_ext ~ '^[a-z0-9]{1,10}$'),
    ADD COLUMN effective_from date,
    ADD COLUMN effective_to date,
    ADD COLUMN failure_detail text CHECK (failure_detail ~ '^[A-Za-z0-9_.:-]{1,64}$'),
    ADD COLUMN failure_retryable boolean,
    ADD CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to > effective_from),
    ADD CHECK (document_id IS NOT NULL OR collection_id IS NOT NULL);

ALTER TABLE knowledge.ingestion_job DROP CONSTRAINT ingestion_job_status_check;
ALTER TABLE knowledge.ingestion_job
    ADD CONSTRAINT ingestion_job_status_check
        CHECK (status IN ('queued', 'running', 'failed', 'done', 'quarantined'));

CREATE UNIQUE INDEX ingestion_job_idempotency
    ON knowledge.ingestion_job (org_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX ingestion_job_quarantined
    ON knowledge.ingestion_job (finished_at DESC) WHERE status = 'quarantined';

CREATE FUNCTION knowledge.quarantine_ingestion_job(p_job uuid, p_worker text,
                                                   p_error_code text, p_detail text)
RETURNS boolean LANGUAGE plpgsql VOLATILE AS $$
BEGIN
    UPDATE knowledge.ingestion_job
       SET status = 'quarantined', error_code = p_error_code, failure_detail = p_detail,
           failure_retryable = false, finished_at = clock_timestamp(),
           locked_by = NULL, locked_at = NULL
     WHERE id = p_job AND status = 'running' AND locked_by = p_worker;
    RETURN FOUND;
END $$;

REVOKE EXECUTE ON FUNCTION knowledge.quarantine_ingestion_job(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION knowledge.quarantine_ingestion_job(uuid, text, text, text)
    TO utinix_worker;
"""

COMMENTS: dict[str, str] = {
    "collection_id": "ORG: collection the document is published into (decides its audience)",
    "doc_family_id": "ORG: logical document a new version supersedes; never a filename",
    "idempotency_key": "ORG: client key; a replay returns the first job",
    "request_fingerprint": "ORG: sha256 of the accepted request body",
    "source_ext": "ORG: file extension only, a type hint (the filename is not kept)",
    "effective_from": "ORG: requested start of validity",
    "effective_to": "ORG: requested end of validity",
    "failure_detail": "ORG: failure subclass code; never a message (it could quote content)",
    "failure_retryable": "ORG: whether the last failure may succeed on retry",
}

DOWNGRADE = """
DROP FUNCTION knowledge.quarantine_ingestion_job(uuid, text, text, text);
DROP INDEX knowledge.ingestion_job_quarantined;
DROP INDEX knowledge.ingestion_job_idempotency;
DELETE FROM knowledge.ingestion_job WHERE status = 'quarantined' OR document_id IS NULL;
ALTER TABLE knowledge.ingestion_job DROP CONSTRAINT ingestion_job_status_check;
ALTER TABLE knowledge.ingestion_job ADD CONSTRAINT ingestion_job_status_check
    CHECK (status IN ('queued', 'running', 'failed', 'done'));
ALTER TABLE knowledge.ingestion_job
    DROP COLUMN collection_id, DROP COLUMN doc_family_id, DROP COLUMN idempotency_key,
    DROP COLUMN request_fingerprint, DROP COLUMN source_ext, DROP COLUMN effective_from,
    DROP COLUMN effective_to, DROP COLUMN failure_detail, DROP COLUMN failure_retryable,
    ALTER COLUMN document_id SET NOT NULL;
"""


def upgrade() -> None:
    op.execute(UPGRADE)
    for column, comment in COMMENTS.items():
        quoted = comment.replace("'", "''")
        op.execute(f"COMMENT ON COLUMN knowledge.ingestion_job.{column} IS '{quoted}'")


def downgrade() -> None:
    op.execute(DOWNGRADE)
