// AI gateway › Gateway policies (/gateway/policies), on the gateway's real limits (Conduit).
// Data: GET /admin/v1/gateway/policies. Read only: policy values change only through an
// approved four-eyes ChangeRequest (I-9).
import { count, useGatewayPolicies } from "../../api/live/gateway";
import { Columns, ItemList, KeyValues, Loadable, PageHeader, Panel, Section, StatusChip, Text } from "../../components";

export default function GatewayPoliciesPage() {
  const policies = useGatewayPolicies();
  return (
    <Section>
      <PageHeader
        title={"Gateway policies"}
        subtitle={"Limits and rules applied to every call, whichever app sends it."}
        actions={<StatusChip label={"Changes need four-eyes approval"} tone="mut" />}
      />
      <Loadable query={policies}>
        {(d) => (
          <>
            <Columns cols={2}>
              <Panel title={"Rate limits"}>
                <KeyValues
                  items={[
                    { label: "Questions per user", value: `${count(d.limits.user_questions_per_minute)} a minute` },
                    { label: "Tokens per user", value: `${count(d.limits.user_tokens_per_minute)} a minute (burst ${count(d.limits.user_burst_tokens)})` },
                    { label: "Tokens per department", value: `${count(d.limits.department_tokens_per_minute)} a minute (burst ${count(d.limits.department_burst_tokens)})` },
                  ]}
                />
              </Panel>
              <Panel title={"Request size"}>
                <KeyValues
                  items={[
                    { label: "Context sent to a model", value: `${count(d.max_context_tokens)} tokens at most` },
                    { label: "One question", value: `${count(d.max_input_chars)} characters at most` },
                    { label: "Messages in a conversation", value: `${count(d.max_messages)} at most` },
                  ]}
                />
              </Panel>
            </Columns>
            <Columns cols={2}>
              <Panel title={"Storage and spend"}>
                <KeyValues
                  items={[
                    { label: "Prompts in the request log", value: d.stores_prompt_text ? "Stored masked" : "Not stored: counts, timing and cost only" },
                    { label: "Keep the request log", value: `${String(d.request_log_retention_days)} days (CERT-In: at least 180)` },
                    { label: "Monthly department budgets", value: d.monthly_budgets_enabled ? "On" : "Off" },
                    { label: "Outside models allowed", value: d.outside_models.length > 0 ? d.outside_models.join(", ") : "None" },
                  ]}
                />
              </Panel>
              <Panel title={"Locked by policy"}>
                <ItemList items={d.locked.map((l) => ({ label: l.label, value: l.value, status: "Locked" }))} />
              </Panel>
            </Columns>
            <Text muted>{"Read only here. A change goes through a ChangeRequest that a second admin approves."}</Text>
          </>
        )}
      </Loadable>
    </Section>
  );
}
