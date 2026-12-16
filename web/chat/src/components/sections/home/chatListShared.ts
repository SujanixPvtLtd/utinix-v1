import { mutate } from "swr";

/** Revalidate every cached chat list (active, archived, filtered, sidebar). */
export const refreshChatLists = (): Promise<unknown> =>
  mutate((key) => typeof key === "string" && key.startsWith("/chats?"));

export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export const ARCHIVE_DAYS = 90;

/** Days until auto-archive when inside the final week, otherwise 0. */
export const archivesInDays = (idleDays?: number): number => {
  if (idleDays === undefined) return 0;
  const left = ARCHIVE_DAYS - idleDays;
  return left <= 7 && left > 0 ? left : 0;
};
