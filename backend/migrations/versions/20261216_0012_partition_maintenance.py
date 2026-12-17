"""partition maintenance: the worker may create months ahead and drop expired ones (AD-PV-01)

0008 and 0010 created `ops.ensure_month_partitions()` but granted it to no role, so nothing could
keep months ahead; after three months rows would pile into the DEFAULT partitions, and creating
that month later fails while DEFAULT holds rows for it. This grants it to `utinix_worker` and adds
`ops.drop_month_partitions_before()`: retention drops whole months, never rows, and refuses any
cutoff inside the locked 180-day floor (I-11). `ops.default_partition_rows()` lets the job alarm
when a DEFAULT partition is not empty.
"""

from __future__ import annotations

from alembic import op

revision: str = "0012_partition_maintenance"
down_revision: str | None = "0011_assistant_proof"

TABLES = "('conversation.message', 'gateway.gateway_request', 'governance.shield_decision')"

FUNCTIONS = r"""
-- Drops the monthly partitions of an allow-listed table that end on or before p_cutoff.
-- The DEFAULT partition is never dropped. Returns how many partitions were dropped.
CREATE FUNCTION ops.drop_month_partitions_before(p_table text, p_cutoff date)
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
        CONTINUE WHEN v_month IS NULL;  -- the DEFAULT partition
        IF to_date(v_month, 'YYYYMM') + interval '1 month' <= p_cutoff THEN
            EXECUTE format('DROP TABLE %s', v_child);
            v_dropped := v_dropped + 1;
        END IF;
    END LOOP;
    RETURN v_dropped;
END $$;

-- Rows sitting in a DEFAULT partition mean the job fell behind; month creation then needs care.
CREATE FUNCTION ops.default_partition_rows(p_table text) RETURNS bigint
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

GRANTED = (
    "ops.ensure_month_partitions(text, date, int)",
    "ops.drop_month_partitions_before(text, date)",
    "ops.default_partition_rows(text)",
)


def upgrade() -> None:
    op.execute(FUNCTIONS)
    for fn in GRANTED:
        op.execute(f"REVOKE EXECUTE ON FUNCTION {fn} FROM PUBLIC")
        op.execute(f"GRANT EXECUTE ON FUNCTION {fn} TO utinix_worker")


def downgrade() -> None:
    op.execute("REVOKE EXECUTE ON FUNCTION ops.ensure_month_partitions(text, date, int) "
               "FROM utinix_worker")  # fmt: skip
    op.execute("DROP FUNCTION ops.default_partition_rows(text)")
    op.execute("DROP FUNCTION ops.drop_month_partitions_before(text, date)")
