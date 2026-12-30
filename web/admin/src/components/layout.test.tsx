// Signing in to the console (#570): the button opens a console session, and shows for a chat session too.
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { apiFetch, needsSignIn, setTransport } from "../api/client";
import { LoadError } from "./layout";

const SIGN_IN = 'href="/auth/login?app=console&amp;return_to=%2Fknowledge%2Fquarantine%3Fpage%3D2"';

beforeEach(() => {
  vi.stubGlobal("window", { location: { origin: "https://admin.test", pathname: "/knowledge/quarantine", search: "?page=2" } });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** What a call that the server refuses this way ends in. */
async function refusal(status: number, code: string): Promise<Error> {
  setTransport(() => Promise.resolve(Response.json({ title: "Refused", status, code }, { status })));
  try {
    await apiFetch("GET", "/admin/v1/directory");
  } catch (error) {
    if (error instanceof Error) return error;
  }
  throw new Error("the call was not refused");
}

const shown = (error: Error) => renderToStaticMarkup(<MemoryRouter><LoadError error={error} /></MemoryRouter>);

test.each([
  [401, "unauthenticated"],
  [403, "console_sign_in_required"],
])("%i %s offers the console's own sign-in, back to this page", async (status, code) => {
  const error = await refusal(status, code);
  expect(needsSignIn(error)).toBe(true);
  expect(shown(error)).toContain(SIGN_IN);
});

test.each([
  [403, "forbidden"],
  [503, "sign_in_unavailable"], // dev identity: Keystone is off, so there is nothing to sign in to
])("%i %s does not", async (status, code) => {
  const error = await refusal(status, code);
  expect(needsSignIn(error)).toBe(false);
  expect(shown(error)).not.toContain("/auth/login");
});
