// Who is signed in to the console and which pages they may open (AD-SH-01, I-2, #54).
// On the real API both come from GET /admin/v1/me: nothing here hard-codes a person. On mocks
// (localhost only) a sample person stands in and every page opens.
import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import { getConsoleMe, type ConsoleMe } from "../api/live/admin";
import { LoadError, Loading } from "../components";
import { isLive, liveRoutes, mocksOn } from "./capabilities";

export interface ConsoleAccess {
  me: ConsoleMe;
  /** Whether a route (a pattern from pages/routes.ts) is shown and routed. */
  canOpen: (path: string) => boolean;
  /** Where "/" goes when the overview is hidden; null when no page is open to this person. */
  home: string | null;
}

const sample: ConsoleMe = {
  name: "Arjun Kumar", department: "IT", roles: ["platform_admin"], withheld_roles: [],
  permissions: [], level: "phr", pages: [],
};

const Ctx = createContext<ConsoleAccess | null>(null);

export function useConsoleAccess(): ConsoleAccess {
  const access = useContext(Ctx);
  if (!access) throw new Error("useConsoleAccess needs ConsoleAccessProvider");
  return access;
}

const roleLabels: Record<string, string> = {
  platform_admin: "Platform admin", security_admin: "Security admin", assistant_owner: "Assistant owner",
  knowledge_owner: "Knowledge owner", budget_owner: "Budget owner", auditor: "Auditor",
};

/** The person's roles, for the account card: "Platform admin · Auditor". */
export const roleLine = (me: ConsoleMe) => me.roles.map((r) => roleLabels[r] ?? r).join(" · ");

export function ConsoleAccessProvider({ children }: { children: ReactNode }) {
  const query = useQuery({ queryKey: ["admin.me"], queryFn: getConsoleMe, enabled: !mocksOn, staleTime: 60_000, retry: false });
  if (mocksOn) return <Ctx value={{ me: sample, canOpen: isLive, home: "/" }}>{children}</Ctx>;
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError error={query.error} />;
  const me = query.data;
  const canOpen = (path: string) => isLive(path) && me.pages.includes(path);
  const home = liveRoutes.find((p) => !p.includes(":") && canOpen(p)) ?? null;
  return <Ctx value={{ me, canOpen, home }}>{children}</Ctx>;
}
