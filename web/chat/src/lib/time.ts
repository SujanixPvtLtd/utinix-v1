export const daysAgo = (n: number): string =>
  new Date(Date.now() - n * 86_400_000).toISOString();

export const hoursAgo = (n: number): string =>
  new Date(Date.now() - n * 3_600_000).toISOString();

export const minutesAgo = (n: number): string =>
  new Date(Date.now() - n * 60_000).toISOString();

export const nowIso = (): string => new Date().toISOString();

export const whenBucket = (
  n: number,
): "today" | "yesterday" | "thisWeek" | "older" =>
  n === 0 ? "today" : n === 1 ? "yesterday" : n === 2 ? "thisWeek" : "older";
