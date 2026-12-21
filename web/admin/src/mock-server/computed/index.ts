// Every computed mock endpoint, by endpoint id. handlers.ts answers these before any JSON mock.
import { access } from "./access";
import { accessPeople } from "./accessPeople";
import { accessPerms } from "./accessPerms";
import type { Computed } from "./types";

export const computed: Record<string, Computed> = { ...access, ...accessPerms, ...accessPeople };
export { Problem, type Ctx } from "./types";
