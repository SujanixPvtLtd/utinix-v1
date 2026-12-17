"""audit retention: a maintenance role may create months ahead and drop expired months (AD-PV-01)

`utinix_audit_retention` (no login; a maintenance login is a member) may run the partition helper
and `audit.drop_month_partitions_before()`, which refuses any cutoff inside the locked 180-day
floor (I-11) and never touches the DEFAULT partition. Dropping a whole month is the only way rows
leave; row-level UPDATE, DELETE and TRUNCATE stay refused.
"""

from __future__ import annotations

from alembic import op

revision: str = "a003_audit_retention"
down_revision: str | None = "a002_tool_call_audit"

TABLES = "('audit.audit_event', 'audit.tool_call_audit')"
ROLE = "utinix_audit_retention"

FUNCTIONS = r"""
-- Where the kept chain starts once old months are dropped: the last dropped event per org.
CREATE TABLE audit.chain_anchor (
    org_id uuid PRIMARY KEY,
    seq bigint NOT NULL CHECK (seq > 0),
    hash text NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
    dropped_through date NOT NULL
);
COMMENT ON COLUMN audit.chain_anchor.org_id IS 'ORG: organisation';
COMMENT ON COLUMN audit.chain_anchor.seq IS 'AUD: last sequence number removed by retention';
COMMENT ON COLUMN audit.chain_anchor.hash IS 'AUD: hash of that event; the kept chain links to it';
COMMENT ON COLUMN audit.chain_anchor.dropped_through IS 'AUD: retention cutoff used';

CREATE FUNCTION audit.drop_month_partitions_before(p_table text, p_cutoff date)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
    v_child regclass;
    v_month text;
    v_dropped integer := 0;
BEGIN
    IF p_table NOT IN __TABLES__ THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'drop_month_partitions_before: not allowed';
    END IF;
    IF p_cutoff IS NULL OR p_cutoff > current_date - 180 THEN
        RAISE EXCEPTION USING ERRCODE = '22023',
            MESSAGE = 'retention cutoff is inside the locked 180-day floor (I-11)';
    END IF;
    FOR v_child IN SELECT inhrelid::regclass FROM pg_inherits
                    WHERE inhparent = p_table::regclass ORDER BY 1 LOOP
        v_month := substring(v_child::text FROM '_([0-9]{6})$');
        CONTINUE WHEN v_month IS NULL;
        IF to_date(v_month, 'YYYYMM') + interval '1 month' <= p_cutoff THEN
            IF p_table = 'audit.audit_event' THEN
                EXECUTE format('INSERT INTO audit.chain_anchor AS a (org_id, seq, hash, '
                    'dropped_through) SELECT DISTINCT ON (org_id) org_id, seq, hash, %L FROM %s '
                    'ORDER BY org_id, seq DESC ON CONFLICT (org_id) DO UPDATE SET seq = '
                    'EXCLUDED.seq, hash = EXCLUDED.hash, '
                    'dropped_through = EXCLUDED.dropped_through '
                    'WHERE EXCLUDED.seq > a.seq', p_cutoff, v_child);
            END IF;
            EXECUTE format('DROP TABLE %s', v_child);
            v_dropped := v_dropped + 1;
        END IF;
    END LOOP;
    RETURN v_dropped;
END $$;

CREATE FUNCTION audit.default_partition_rows(p_table text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_count bigint;
BEGIN
    IF p_table NOT IN __TABLES__ THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'default_partition_rows: not allowed';
    END IF;
    EXECUTE format('SELECT count(*) FROM %s_default', p_table) INTO v_count;
    RETURN v_count;
END $$;
""".replace("__TABLES__", TABLES)

VERIFY = "audit.verify_chain(uuid)"
VERIFY_OLD = (
    "    e audit.audit_event;\n",
    "    FOR e IN SELECT * FROM audit.audit_event WHERE org_id = p_org ORDER BY seq LOOP",
)
VERIFY_NEW = (
    "    e audit.audit_event;\n    anchor audit.chain_anchor;\n",
    "    SELECT * INTO anchor FROM audit.chain_anchor WHERE org_id = p_org;\n"
    "    IF FOUND THEN expected_prev := anchor.hash; expected_seq := anchor.seq + 1; END IF;\n"
    "    FOR e IN SELECT * FROM audit.audit_event WHERE org_id = p_org ORDER BY seq LOOP",
)


def _patch_verify(old: tuple[str, str], new: tuple[str, str]) -> None:
    """Start verification at the retention anchor; the rest of verify_chain stays as it is."""
    sql = f"pg_get_functiondef('{VERIFY}'::regprocedure)"
    for a, b in zip(old, new, strict=True):
        sql = f"replace({sql}, {_lit(a)}, {_lit(b)})"
    op.execute(f"DO $$ BEGIN EXECUTE {sql}; END $$")


def _lit(value: str) -> str:
    return "E'" + value.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n") + "'"


GRANTED = (
    "audit.ensure_month_partitions(text, date, int)",
    "audit.drop_month_partitions_before(text, date)",
    "audit.default_partition_rows(text)",
)


def upgrade() -> None:
    op.execute(
        f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{ROLE}') "  # noqa: S608 - constant role name
        f"THEN CREATE ROLE {ROLE} NOLOGIN; END IF; END $$"
    )
    op.execute(FUNCTIONS)
    _patch_verify(VERIFY_OLD, VERIFY_NEW)
    op.execute("GRANT SELECT ON audit.chain_anchor TO utinix_auditor")
    op.execute(f"GRANT USAGE ON SCHEMA audit TO {ROLE}")
    for fn in GRANTED:
        op.execute(f"REVOKE EXECUTE ON FUNCTION {fn} FROM PUBLIC")
        op.execute(f"GRANT EXECUTE ON FUNCTION {fn} TO {ROLE}")


def downgrade() -> None:
    _patch_verify(VERIFY_NEW, VERIFY_OLD)
    op.execute("DROP FUNCTION audit.default_partition_rows(text)")
    op.execute("DROP FUNCTION audit.drop_month_partitions_before(text, date)")
    op.execute("DROP TABLE audit.chain_anchor")
    op.execute(f"REVOKE ALL ON FUNCTION audit.ensure_month_partitions(text, date, int) FROM {ROLE}")
    op.execute(f"REVOKE ALL ON SCHEMA audit FROM {ROLE}")
    # Roles are cluster-wide and may be shared by other databases: the role stays.
