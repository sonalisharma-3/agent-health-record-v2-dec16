# Agent-native changelog

## 1.0.0 · Initial release

Agents connect to the platform at `/agent-native/mcp?branch=<practice-copy>`. The server uses the platform session and the platform role map. It serves stateless Streamable HTTP with JSON responses. Send the usual MCP initialize request, the initialized notification and tools/list. The live reference at `/agent-native/info` and the `hospital.info` tool share a registry. Both include schemas, native source views and example calls.

| Tool | Inputs | Result and friction addressed | Example arguments |
| --- | --- | --- | --- |
| `hospital.info` | Empty object | Lists tools, arguments, limits and sources so an agent can discover the relevant application. | `{}` |
| `records.query` | Record types, patient or exact identifier, optional codes, text alternatives, time bounds, status, direct link or linked selector | Returns a timeline, complete match count, record versions, clinical versus record timestamps and next offset. It replaces repeated loading and prior-record navigation. | `{"select":{"types":["Patient"],"identifier":"caller-supplied-mrn"}}` |
| `records.inspect` | Exact references, optional patient, JSON pointers and field window | Returns the selected fields side by side with their sources. Missing fields are explicit. Plain-text attachments can be decoded and read in windows. | `{"refs":["DiagnosticReport/report-id"],"paths":["/conclusion","/issued","/result"]}` |
| `records.measure` | One selector or ordered versioned operands, operation, optional quantity pointer and grouping | Returns a count, sum, difference or ratio and the contributing records. Clinical time exclusions, incompatible units and shared identifiers remain visible. | `{"operation":"count","select":{"patient":"patient-id","types":["Specimen"]},"groupBy":["status"]}` |
| `workspace.read` | Named native view, required resource or patient identifiers, view-specific inputs, optional JSON pointer, search term and window | Retrieves source-linked chart, ward, monitoring, imaging, pathology, pharmacy, catalogue, billing, payer and portal evidence. Frame and tile views return MCP image blocks. | `{"view":"catalog","path":"/panels","limit":5}` |
| `records.write` | Explicit preview or commit, patient, complete native resource, expected version, stable request key, rationale and optional versioned evidence | Returns the proposed or committed version or native validation details. It supports retries, conflicts, and review of the persisted status. | `{"mode":"preview","patient":"patient-id","resource":{"resourceType":"Task","for":{"reference":"Patient/patient-id"},"intent":"plan","status":"requested"},"expectedVersion":"0","requestKey":"caller-intent-key","reason":"Caller-supplied rationale"}` |

### Reading across applications

Resolve an identifier with `records.query`, then reuse the returned patient id. Selectors accept an inclusive `from` and exclusive `until`, both with offsets. Use `day` for the calendar day as written. A partial or offset-free time stays visible in an unrestricted search. A bounded instant search reports how many otherwise matching records had unresolved time. `linkedTo` follows an actual FHIR reference in the same chart. It can find observations connected to qualifying orders, reports connected to observations, or tasks connected to an encounter.

Pass the returned `asOf` when following `nextOffset`. Reuse the same branch, selector and optional `viewToken` to check for backfilled or changed query membership. Counts cover the full visible selection before paging. A source link opens the native resource on the selected branch and at the recorded snapshot. For historical comparisons, inspect the same reference under two record cutoffs. Select `/component`, `/referenceRange`, `/extension`, `/series` or another original field to examine the evidence behind a summary.

DICOM previews use the selected series, SOP instance and zero-based frame. The response identifies the stored or inferred display window, original geometry, spacing tag and display sampling step. The frame reader supports the platform's native uncompressed and RLE pixel formats within its stated size limits. Whole-slide tiles use the source pyramid level and tile coordinates. Missing media and decoding errors return tool errors.

The coverage requirement view requires a patient, service codes, service date, place of service and urgency. It returns the platform response with its coverage source and exact inputs. Missing coverage yields an unknown requirement. Policy searches retain the native versions and usability field. Payer views run with a record snapshot so opening one cannot advance the insurance clock. The native catalogue and external reference tables have their own release histories.

### Writing and verification

The write surface supports native `Task`, `Communication` and `DocumentReference` resources. Preview and commit require a live sandbox. For a create, omit the resource id and pass expected version `"0"`. Use the same request key and payload for retries. For an edit, pass the current resource id and expected version. Reversal follows the native resource lifecycle through cancellation, correction or addendum. Native audit records retain the actor, branch, supplied rationale and cited source versions. The platform keeps its global TraceStep log on main and its clinical changes on the sandbox.

Run the suite from the platform directory with the platform’s Node 22 runtime.

```sh
node --test agent-native/tests/*.test.mjs
```

To include imported records, set `AGENT_TEST_RECORD_URL` to the platform's PostgreSQL database and `AGENT_TEST_EXCLUDED_IDENTIFIERS` to a JSON file containing the identifiers to withhold. The imported-record test enforces PostgreSQL read-only mode for every connection and selects two distinct eligible charts. Fixture and write tests run in isolated test stores.
