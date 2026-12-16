// Assistant › overview (/assistant/:id).
// Data: assistants.getAssistantOverview, assistants.saveDraft, assistants.changeOwner.
// Generated from the utinix-admin mockup; edit freely, it is not regenerated.
import { useParams } from "react-router";
import * as api from "../../api/endpoints/assistants";
import { useApiMutation, useApiQuery } from "../../api/hooks";
import type { AssistantUsedByAgent } from "../../api/types/assistants";
import {
  ActionButton,
  CapabilityGate,
  Columns,
  Crumbs,
  Inline,
  ItemList,
  KeyValues,
  Loadable,
  NavButton,
  NavLink,
  PageHeader,
  PageTabs,
  Panel,
  Section,
  SettingInput,
  StatGrid,
  Tags,
  Text,
} from "../../components";

export default function AssistantOverviewPage() {
  const { id = "" } = useParams();
  const summary = useApiQuery(api.getAssistantOverview, { assistantId: id });
  const saveDraft = useApiMutation(api.saveDraft, { assistantId: id });
  return (
    <Section>
      <Crumbs items={[{ label: "Assistants", to: "/assistants" }]} />
      <Loadable query={summary}>
        {(d) => (
          <>
            <PageHeader
              title={d.title ?? ""}
              subtitle={d.subtitle}
              actions={<>{d.badges ? <Tags items={d.badges} /> : null}</>}
            />
            <PageTabs
              tabs={[
                { label: "Overview", to: `/assistant/${id}/overview` },
                { label: "Prompt versions", to: `/assistant/${id}/prompts` },
                { label: "Knowledge", to: `/assistant/${id}/knowledge` },
                { label: "Tools", to: `/assistant/${id}/tools` },
                { label: "Guardrails", to: `/assistant/${id}/guardrails` },
                { label: "Tests", to: `/assistant/${id}/tests` },
                { label: "Rollout", to: `/assistant/${id}/rollout` },
              ]}
            />
            <StatGrid stats={d.stats} />
            <Columns cols={2}>
              <Panel title={"Configuration"}>
                <KeyValues items={d.configurationDetails} />
              </Panel>
              <Panel title={"Instructions"}>
                <SettingInput
                  ep={api.saveDraft}
                  params={{ assistantId: id }}
                  field="instructions"
                  value={d.instructions ?? ""}
                  label={"Assistant instructions"}
                  multiline
                  disabled={saveDraft.isPending}
                />
                <CapabilityGate capability={"SAVE_DRAFT"}>
                  <ActionButton
                    ep={api.saveDraft}
                    params={{ assistantId: id }}
                    body={{ instructions: d.instructions ?? "" }}
                    label={"Save draft"}
                    variant="primary"
                    disabled={saveDraft.isPending || !d.instructions}
                  />
                </CapabilityGate>
              </Panel>
            </Columns>
            <Columns cols={2}>
              <Panel title={"Used by agents"}>
                {(d.usedByAgents ?? []).map((a: AssistantUsedByAgent) => (
                  <NavLink key={a.id} to={`/agent/${a.id}`}>
                    {`${a.agent}${a.status ? " " + a.status : ""}`}
                  </NavLink>
                ))}
                <NavButton to={"/agents/registry"} label={"Agent registry"} />
              </Panel>
              <Panel title={"Watch it"}>
                <NavLink to={"/monitoring/usage"}>{"Usage and cost"}</NavLink>
                <NavLink to={"/monitoring/feedback"}>{"Feedback from staff"}</NavLink>
                <NavLink to={"/guardrails/decisions"}>{"Guardrail decisions"}</NavLink>
                <NavLink to={"/quality/runs"}>{"Test runs"}</NavLink>
                <NavLink to={"/monitoring/audit"}>{"Audit log"}</NavLink>
              </Panel>
            </Columns>
            <Columns cols={2}>
              <Panel
                title={"Owner"}
                aside={
                  <>
                    <CapabilityGate capability={"CHANGE_OWNER"}>
                      <ActionButton ep={api.changeOwner} params={{ assistantId: id }} label={"Change owner"} />
                    </CapabilityGate>
                  </>
                }
              >
                <ItemList items={d.ownerItems} />
                <Inline>{d.text ? <Text muted>{d.text}</Text> : null}</Inline>
                <NavLink to={"/assistants/owners"}>{"What owners can change"}</NavLink>
              </Panel>
              <Panel title={"Recent owner changes"}>
                <ItemList items={d.recentOwnerChangesItems} />
                <NavLink to={"/assistants/owners"}>{"All owner changes"}</NavLink>
              </Panel>
            </Columns>
          </>
        )}
      </Loadable>
    </Section>
  );
}
