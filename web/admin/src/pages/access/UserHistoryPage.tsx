// User › history (/user/:id/history).
// Data: access.getUserHistory, access.listUserHistory, access.signOutEverywhere5, access.suspend5, access.extendAccount3.
// Generated from the utinix-admin mockup; edit freely, it is not regenerated.
import { useParams } from "react-router";
import * as api from "../../api/endpoints/access";
import { useApiQuery } from "../../api/hooks";
import type { UserHistoryRow } from "../../api/types/access";
import type { Column } from "../../components";
import {
  ActionButton,
  CapabilityGate,
  ConfirmButton,
  Crumbs,
  DataTable,
  ItemList,
  Loadable,
  PageHeader,
  PageTabs,
  RichCell,
  Section,
} from "../../components";

const colsHistory: Column<UserHistoryRow>[] = [
  { label: "When", width: "18%", render: (r) => <RichCell text={r.when} /> },
  { label: "Change", width: "50%", render: (r) => <RichCell text={r.change} /> },
  { label: "By", width: "32%", render: (r) => <RichCell text={r.by} /> },
];

export default function UserHistoryPage() {
  const { id = "" } = useParams();
  const summary = useApiQuery(api.getUserHistory, { userId: id });
  const qHistory = useApiQuery(api.listUserHistory, { userId: id });
  return (
    <Section>
      <Crumbs items={[{ label: "Users & access", to: "/access/users" }]} />
      <Loadable query={summary}>
        {(d) => (
          <>
            <PageHeader
              title={d.title ?? ""}
              subtitle={d.subtitle}
              actions={
                <>
                  <CapabilityGate capability={"SIGN_OUT_EVERYWHERE"}>
                    <ConfirmButton ep={api.signOutEverywhere5} params={{ userId: id }} label={"Sign out everywhere"} variant="danger" confirm={"Sign out of every device for this user?"} />
                  </CapabilityGate>
                  <CapabilityGate capability={"SUSPEND_USER"}>
                    <ConfirmButton ep={api.suspend5} params={{ userId: id }} label={"Suspend"} variant="danger" confirm={"Suspend this account?"} />
                  </CapabilityGate>
                  <CapabilityGate capability={"EXTEND_ACCOUNT"}>
                    <ActionButton ep={api.extendAccount3} params={{ userId: id }} label={"Extend account"} />
                  </CapabilityGate>
                </>
              }
            />
            <ItemList items={d.items} />
            <PageTabs
              tabs={[
                { label: "Overview", to: `/user/${id}/overview` },
                { label: "Effective access", to: `/user/${id}/access` },
                { label: "Sign-in & devices", to: `/user/${id}/signin` },
                { label: "Activity", to: `/user/${id}/activity` },
                { label: "History", to: `/user/${id}/history` },
              ]}
            />
            <DataTable query={qHistory} columns={colsHistory} />
          </>
        )}
      </Loadable>
    </Section>
  );
}
