# Feature flags

Every flag that changes what ships is listed here with an owner and an expiry (definition of
done, item 9). A flag is removed by its removal condition or by its expiry, whichever is first.

| Flag | Default | Owner | Expiry | Removal condition |
|---|---|---|---|---|
| `UTINIX_LENS_DOCLING` | off | Narasimha | 2027-03-31 | when OCR lands or by the expiry, whichever is first; on Spark A only after a budget-sheet entry |
| `UTINIX_LENS_OCR` | off | Narasimha | 2027-03-31 | when the OCR models have a budget-sheet entry and run on Spark A, or by the expiry |
| `UTINIX_WEAVE_LANE_RULES` | off | Madhan | 2027-02-28 | when the rule-based lane prompt beats the legacy prompt on the golden set (Proof run against #694), or by the expiry |

`UTINIX_LENS_OCR` (`on` or `off`) makes the Lens worker read scanned pages and pictures through
the OCR service at `UTINIX_OCR_URL` (required when on). Off, a scan is refused as `needs_ocr`. The
worker reads it once, at start-up; any other value stops it. See
[deploy/lens/README.md](../deploy/lens/README.md).

`UTINIX_LENS_DOCLING` (`on` or `off`) makes the Lens worker parse PDF, DOCX and PPTX with Docling
in a sandboxed child process. Turning it on also needs `UTINIX_DOCLING_ARTIFACTS`, the folder of
model weights. The worker reads both once, at start-up; any value other than `on` or `off`
stops it. See `backend/src/utinix_server/parser_registry.py` and
[ADR 0031](adr/0031-docling-parser-licences.md).

`UTINIX_WEAVE_LANE_RULES` (`on` or `off`) makes the API's `GatewayLaneClassifier` send the new
rule-based lane prompt and anchor the model's `Today:` to the current IST date. Off, it sends
main's prompt verbatim. The server reads the env once per classifier call via
`api/chat.py::lane_rules_from_env`. See `backend/src/utinix/api/wiring.py::_LANE_PROMPT` and
`_LANE_PROMPT_LEGACY`, and [#694](https://github.com/SujanixPvtLtd/utinix-v1/issues/694).
