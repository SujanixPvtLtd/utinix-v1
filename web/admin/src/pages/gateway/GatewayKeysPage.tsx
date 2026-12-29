// AI gateway › Keys (/gateway/keys), on the real key status (Conduit).
// Data: GET /admin/v1/gateway/keys: whether each department holds a LiteLLM key for our models and
// for outside models, from the file the department sync writes. Never a key's value (I-1).
import { useQuery } from "@tanstack/react-query";
import { count, fetchKeys, type GatewayKeyRow } from "../../api/live/gateway";
import type { ListResponse } from "../../api/types/common";
import type { Column } from "../../components";
import { DataTable, Loadable, PageHeader, Panel, RichCell, Section, StatusChip, Text } from "../../components";

type Row = GatewayKeyRow & { id: string };

const when = (iso: string | null): string =>
  iso === null ? "No calls in 30 days" : new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const cols: Column<Row>[] = [
  { label: "Department", width: "24%", render: (r) => <RichCell text={r.department} bold /> },
  { label: "Key for our models", width: "18%", render: (r) => <RichCell status={r.internal_key ? "Active" : "Missing"} /> },
  { label: "Key for outside models", width: "18%", render: (r) => <RichCell status={r.external_key ? "Active" : "None"} /> },
  { label: "Requests, 30 days", width: "16%", align: "right", render: (r) => <RichCell text={count(r.requests_30d)} /> },
  { label: "Last call", width: "24%", align: "right", render: (r) => <RichCell text={when(r.last_request_at)} /> },
];

export default function GatewayKeysPage() {
  const keys = useQuery({ queryKey: ["live.gateway.keys"], queryFn: fetchKeys });
  const rows = useQuery({
    queryKey: ["live.gateway.keys.rows", keys.dataUpdatedAt],
    enabled: keys.isSuccess,
    queryFn: (): ListResponse<Row> => {
      const items = (keys.data?.rows ?? []).map((r) => ({ ...r, id: r.department }));
      return { items, total: items.length };
    },
  });
  return (
    <Section>
      <PageHeader
        title={"Keys"}
        subtitle={"Each department calls the gateway with its own key, so its spend and budget are counted separately. Keys are never shown here."}
        actions={keys.data ? <StatusChip label={keys.data.key_file ? "Department keys in use" : "No department keys yet"} tone={keys.data.key_file ? "ok" : "warn"} /> : null}
      />
      <Loadable query={keys}>
        {(d) =>
          d.key_file ? null : (
            <Panel>
              <Text>{"Every call uses the gateway's default key, so spend is not split by department at the proxy yet."}</Text>
              <Text muted>{"The department sync job creates one key per department and writes them to the key file the API reads."}</Text>
            </Panel>
          )
        }
      </Loadable>
      <DataTable query={rows} columns={cols} />
    </Section>
  );
}
