// Scaffold logger — replaced with pulse telemetry once /pulse/web lands.
// No request bodies, no PII; keep arguments at `unknown` so callers cannot leak typed secrets.
export const log = {
  error: (..._: unknown[]): void => void 0,
  warn: (..._: unknown[]): void => void 0,
  info: (..._: unknown[]): void => void 0,
  debug: (..._: unknown[]): void => void 0,
};
