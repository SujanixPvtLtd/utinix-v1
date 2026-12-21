// Every computed mock endpoint, by endpoint id. handlers.ts answers these before any JSON mock.
import { access } from "./access";
import type { Computed } from "./types";

export const computed: Record<string, Computed> = { ...access };
export { Problem, type Ctx } from "./types";
