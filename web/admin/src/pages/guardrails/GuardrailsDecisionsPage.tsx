// Guardrails › Decision log (/guardrails/decisions).
// Data: guardrails.getDecisionsSummary, guardrails.listDecisions, guardrails.exportAction.
// Generated from the utinix-admin mockup; edit freely, it is not regenerated.
import * as api from "../../api/endpoints/guardrails";
import { useApiQuery } from "../../api/hooks";
import type { ListResponse } from "../../api/types/common";
import type { DecisionsRow, DecisionsSummary } from "../../api/types/guardrails";
import type { Column } from "../../components";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActionButton,
  CapabilityGate,
  DataTable,
  Inline,
  Loading,
  LoadError,
  Loadable,
  PageHeader,
  RichCell,
  Section,
  SegmentFilter,
  SettingInput,
  SettingRow,
  Text,
} from "../../components";

const colsDecisions: Column<DecisionsRow>[] = [
  { label: "Time", width: "9%", render: (r) => <RichCell text={r.time} /> },
  { label: "Request", width: "11%", render: (r) => <RichCell text={r.request} code /> },
  { label: "Assistant", width: "18%", render: (r) => <RichCell text={r.assistant} /> },
  { label: "Asked from", width: "15%", render: (r) => <RichCell note={r.asked} /> },
  { label: "Check", width: "17%", render: (r) => <RichCell text={r.check} /> },
  { label: "Decision", width: "9%", render: (r) => <RichCell status={r.decision} /> },
  { label: "Reason", width: "21%", render: (r) => <RichCell text={r.reason} /> },
];

export default function GuardrailsDecisionsPage() {
  const summary = useApiQuery(api.getDecisionsSummary);
  const qDecisions = useApiQuery(api.listDecisions);
  const [decisionFilter, setDecisionFilter] = useState<string>("");

  return (
    <Section>
      <Loadable query={summary}>
        {(d: DecisionsSummary) => (
          <>
            <PageHeader
              title={"Decision log"}
              subtitle={
                "Every guardrail decision with its reason, rule version and request ID. Kept 180 days in India. Read-only until the four-eyes ChangeRequest flow exists (I-9)."
              }
              actions={
                <>
                  <CapabilityGate capability={"EXPORT"}>
                    <ActionButton ep={api.exportAction} label={"Export"} />
                  </CapabilityGate>
                </>
              }
            />
            <Inline>
              <SegmentFilter
                options={["All", "Pass", "Redact", "Retry", "Block"]}
                label={"Decision filter"}
                value={decisionFilter || "All"}
                onChange={(v) => { setDecisionFilter(v === "All" ? "" : v); }}
              />
            </Inline>
            <SettingRow label={"Filter decisions"} note={"Read-only until the ChangeRequest flow exists."}>
              <SettingInput
                ep={api.updateDecisionsSettings}
                field="passRedactRetryBlock"
                value={d.settings.passRedactRetryBlock}
                label={"Filter decisions"}
                placeholder={"Search request ID, assistant or reason"}
                disabled
              />
            </SettingRow>
            <Text muted>
              {"Guardrail decision settings cannot be changed from this page until an approved four-eyes ChangeRequest flow exists."}
            </Text>
            {qDecisions.isPending ? (
              <Loading />
            ) : qDecisions.isError ? (
              <LoadError error={qDecisions.error} />
            ) : (
              <DataTable
                query={
                  {
                    data: {
                      items: decisionFilter
                        ? qDecisions.data.items.filter((r) => r.decision === decisionFilter)
                        : qDecisions.data.items,
                      total: qDecisions.data.items.length,
                    },
                  } as unknown as UseQueryResult<ListResponse<DecisionsRow>>
                }
                columns={colsDecisions}
              />
            )}
          </>
        )}
      </Loadable>
    </Section>
  );
}
