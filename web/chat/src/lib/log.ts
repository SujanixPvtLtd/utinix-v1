// Scaffold logger — replaced with pulse telemetry once /pulse/web lands.
// No request bodies, no PII; arguments are never read, so callers cannot leak typed secrets.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- intentionally ignores its arguments
const noop = (..._args: unknown[]): void => undefined;

export const log = {
  error: noop,
  warn: noop,
  info: noop,
  debug: noop,
};
