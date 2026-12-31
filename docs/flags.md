# Feature flags

Every flag that changes what ships is listed here with an owner and an expiry (definition of
done, item 9). A flag is removed by its removal condition or by its expiry, whichever is first.

| Flag | Default | Owner | Expiry | Removal condition |
|---|---|---|---|---|
| `UTINIX_LENS_DOCLING` | off | Narasimha | 2027-03-31 | when OCR lands or by the expiry, whichever is first; on Spark A only after a budget-sheet entry |
| `UTINIX_LENS_OCR` | off | Narasimha | 2027-03-31 | when the OCR models have a budget-sheet entry and run on Spark A, or by the expiry |
| `UTINIX_WEAVE_PARTIAL_PATH` | off | Madhan | 2027-02-28 | when the partial-with-closest-clause path beats the plain refusal on the golden set (Proof run against #694 / #133), or by the expiry |

`UTINIX_LENS_OCR` (`on` or `off`) makes the Lens worker read scanned pages and pictures through
the OCR service at `UTINIX_OCR_URL` (required when on). Off, a scan is refused as `needs_ocr`. The
worker reads it once, at start-up; any other value stops it. See
[deploy/lens/README.md](../deploy/lens/README.md).

`UTINIX_LENS_DOCLING` (`on` or `off`) makes the Lens worker parse PDF, DOCX and PPTX with Docling
in a sandboxed child process. Turning it on also needs `UTINIX_DOCLING_ARTIFACTS`, the folder of
model weights. The worker reads both once, at start-up; any value other than `on` or `off`
stops it. See `backend/src/utinix_server/parser_registry.py` and
[ADR 0031](adr/0031-docling-parser-licences.md).

`UTINIX_WEAVE_PARTIAL_PATH` (`on` or `off`) makes Weave's FSM reply with a helpful
partial-with-closest-clause when the top retrieval score sits in `[partial_floor, threshold)`
after the chat-file fallback has already been tried. Off, the FSM refuses as `not_found` with
no partial path. The server reads the env once per request via `api/chat.py::partial_path_from_env`.
Partial replies are stored as refused so they do not inflate `answered` metrics. See
`backend/src/utinix/weave/internal/fsm.py::_partial_with_closest_clause` and
[#694](https://github.com/SujanixPvtLtd/utinix-v1/issues/694).
