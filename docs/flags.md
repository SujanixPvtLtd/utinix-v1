# Feature flags

Every flag that changes what ships is listed here with an owner and an expiry (definition of
done, item 9). A flag is removed by its removal condition or by its expiry, whichever is first.

| Flag | Default | Owner | Expiry | Removal condition |
|---|---|---|---|---|
| `UTINIX_LENS_DOCLING` | off | Narasimha | 2027-03-31 | when OCR lands or by the expiry, whichever is first; on Spark A only after a budget-sheet entry |
| `UTINIX_LENS_OCR` | off | Narasimha | 2027-03-31 | when the OCR models have a budget-sheet entry and run on Spark A, or by the expiry |
| `UTINIX_WEAVE_LANGUAGE_GATE` | off | Madhan | 2027-02-28 | when the 22-code detector beats the script-only gate on the golden set (Proof run against #610 / #133), or by the expiry |

`UTINIX_LENS_OCR` (`on` or `off`) makes the Lens worker read scanned pages and pictures through
the OCR service at `UTINIX_OCR_URL` (required when on). Off, a scan is refused as `needs_ocr`. The
worker reads it once, at start-up; any other value stops it. See
[deploy/lens/README.md](../deploy/lens/README.md).

`UTINIX_LENS_DOCLING` (`on` or `off`) makes the Lens worker parse PDF, DOCX and PPTX with Docling
in a sandboxed child process. Turning it on also needs `UTINIX_DOCLING_ARTIFACTS`, the folder of
model weights. The worker reads both once, at start-up; any value other than `on` or `off`
stops it. See `backend/src/utinix_server/parser_registry.py` and
[ADR 0031](adr/0031-docling-parser-licences.md).

`UTINIX_WEAVE_LANGUAGE_GATE` (`on` or `off`) picks the stricter body-language check. Off
(default), the FSM compares the **dominant script** of the question and the answer so a
Marathi/Nepali/Konkani/Maithili answer (Devanagari, same script as a Hindi question) is not
refused. This matches main's pre-#610 behaviour. On, the FSM compares codes from the
22-language detector — stricter, but needs the Proof run (#133) against #694 before it goes
live. The `Language:` line in the generator prompt and the schema's language const come from
the 22-code detector in either mode (see PR body); only the body check is flagged. See
`backend/src/utinix/weave/internal/fsm.py` and
[#610](https://github.com/SujanixPvtLtd/utinix-v1/issues/610).
