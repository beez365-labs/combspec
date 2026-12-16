# Design patterns

Combspec is built around the API design patterns below. Each row says what Combspec does about the pattern and links to the full explanation, with diagrams, in the article [API design patterns partners can rely on](https://beez365.com/articles/api-design-patterns/), or in [API-first design](https://beez365.com/articles/api-first-design/) for the contract itself.

<!-- comment: if a heading changes in the articles, update the anchors here the same day. The website build fails when a heading this page links to disappears (src/content/tools/combspec.md, pinnedAnchors). -->

## Writing the contract

| Pattern | In one line | How Combspec helps | Stage | Read more |
| --- | --- | --- | --- | --- |
| Contract first | Agree the contract before coding; generate one OpenAPI document for docs, gateway and code | `generate`; `check` fails CI when the committed OpenAPI is out of date | 1 | [What API-first means](https://beez365.com/articles/api-first-design/#what-api-first-means) |
| One file per operation | Each operation is one Markdown file with fixed sections, readable top to bottom | `validate` checks every section, table and sample | 0–1 | [One source, two readers](https://beez365.com/articles/api-first-design/#one-source-two-readers) |
| Structure by convention | The folder is the tag, the file name is the operationId | Layout checks; `init` builds the folders, `add` creates an endpoint file in the right one | 1 | [Decide once, write it down](https://beez365.com/articles/api-design-patterns/#decide-once-write-it-down) |
| One owner per schema | A schema lives in one endpoint file, or in the shared files when it is truly shared | Duplicate names are errors; a shared schema with one user is a warning | 1–2 | [How the contract grew](https://beez365.com/articles/api-first-design/#how-the-contract-grew) |
| Deferred operations | Known future operations are listed, not forgotten | Reads the deferred list and shows it in the report | 2 | [Trace every operation to a requirement](https://beez365.com/articles/api-design-patterns/#trace-every-operation-to-a-requirement) |
| Requirement tracing | Every operation names the requirements it serves | Coverage report: requirements with no operation, operations with no requirement | 2 | [Trace every operation to a requirement](https://beez365.com/articles/api-design-patterns/#trace-every-operation-to-a-requirement) |
| Fit the patterns to the API | A few patterns belong in every API from the first endpoint; the rest are added when the first operation needs them | No check: a design decision, written down in the conventions file. `init` starts with the ones every API needs (one error shape, a correlation id, an idempotency key, one paging standard) | – | [Fit the patterns to the API](https://beez365.com/articles/api-design-patterns/#fit-the-patterns-to-the-api) |

## Resources and operations

| Pattern | In one line | How Combspec helps | Stage | Read more |
| --- | --- | --- | --- | --- |
| Nouns in paths, safe `GET` | URLs name things; `GET` never changes anything; actions are `POST` to a named sub-resource | Lint: verbs in paths, a `GET` with a body or a 202 | 2 | [Designing resources and operations](https://beez365.com/articles/api-design-patterns/#designing-resources-and-operations) |
| One path-parameter style | Every path parameter uses the same case style | Lint: mixed styles | 2 | [Designing resources and operations](https://beez365.com/articles/api-design-patterns/#designing-resources-and-operations) |
| Status codes | Each outcome has one status code, used the same way everywhere | Checks success and error statuses against the conventions | 1 | [Designing resources and operations](https://beez365.com/articles/api-design-patterns/#designing-resources-and-operations) |
| Long-running work | `POST` returns 202 and a job id; the partner polls with `GET` until it is done, or gets an optional webhook notification | Lint: a 202 must say how to check on the job | 2 | [Long-running work](https://beez365.com/articles/api-design-patterns/#long-running-work) |
| File uploads | Upload the content first, then link it to the record by id | Supports the pattern through shared schemas; no special check | 1 | [File uploads](https://beez365.com/articles/api-design-patterns/#file-uploads) |
| Paging | One paging standard for every list, defined once | Paging parameters and envelope come from the conventions file and are reused | 1 | [Paging](https://beez365.com/articles/api-design-patterns/#paging) |
| Reference data | Small code lists from one lookup operation, cached by callers | No special check | – | [Reference data](https://beez365.com/articles/api-design-patterns/#reference-data) |
| Bulk sync | A generated extract instead of thousands of single calls | Uses the long-running work checks | 2 | [Bulk sync](https://beez365.com/articles/api-design-patterns/#bulk-sync) |
| Discovery | `GET /` returns the version, lifecycle status and the OpenAPI link | Title and version come from the conventions file | 1 | [Discovery](https://beez365.com/articles/api-design-patterns/#discovery) |

## Errors, security and change

| Pattern | In one line | How Combspec helps | Stage | Read more |
| --- | --- | --- | --- | --- |
| One error envelope | Every error uses the same problem-details shape | The shared error schema is required; error samples are checked against it | 1 | [Errors, correlation and idempotency](https://beez365.com/articles/api-design-patterns/#errors-correlation-and-idempotency) |
| Business errors in the contract | Each operation lists its error codes, statuses and exact messages | Validation Errors table: any 4xx status, grouped by status in the output; samples must use listed codes | 1 | [Errors, correlation and idempotency](https://beez365.com/articles/api-design-patterns/#errors-correlation-and-idempotency) |
| Correlation id | Every request carries an id that appears in every log line and error | A header declared once in the conventions is required on every endpoint | 2 | [Errors, correlation and idempotency](https://beez365.com/articles/api-design-patterns/#errors-correlation-and-idempotency) |
| Idempotency | Writes accept a key that makes retries safe | Lint: writes without `Idempotency-Key` | 2 | [Errors, correlation and idempotency](https://beez365.com/articles/api-design-patterns/#errors-correlation-and-idempotency) |
| API code vs gateway | Security lives in the API; partner management in the gateway | Security headers become security schemes, not parameters; gateway-ready output checks later | 1, 4 | [API code vs gateway responsibility](https://beez365.com/articles/api-design-patterns/#api-code-vs-gateway-responsibility) |
| Versioning | Major version in the base path; breaking changes only in a new major version | Compare two versions and flag breaking changes | 4 | [Versioning and change policy](https://beez365.com/articles/api-design-patterns/#versioning-and-change-policy) |
