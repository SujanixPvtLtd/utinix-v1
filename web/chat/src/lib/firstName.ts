import type { UserRef } from "services/api/types";

// The greeting's first name from GET /me `user.name` (SH-06). When the directory gives no display
// name the server sends the user id instead, so a name equal to the id, or one that looks like an
// email address, greets with no name rather than an id.
export const firstName = (user: Pick<UserRef, "id" | "name"> | null | undefined): string => {
  const name = user?.name.trim() ?? "";
  if (name === "" || name === user?.id || name.includes("@")) return "";
  return name.split(/\s+/)[0] ?? "";
};
