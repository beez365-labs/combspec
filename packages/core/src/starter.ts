import { ENDPOINT_TEMPLATE, fillTemplate } from "./endpointTemplate.js";
import type { SourceFile } from "./project.js";
import { layoutFolders, type Layout } from "./settings.js";

/** The tag and operation of the sample endpoint `combspec init` writes. */
export const STARTER_ENDPOINT = { tag: "items", operationId: "getItem" } as const;

const conventions = (title: string) => `# Conventions

<!-- Rules every operation follows. Change these to fit your API; the endpoint template uses the same headers and error statuses. -->

## API

|  |  |
| --- | --- |
| **Title** | \`${title}\` |
| **Version** | \`0.1.0\` |
| **Base Path** | \`/v1\` |
| **Servers** | \`https://api.example.com\` |
| **Description** | \`What the API is for, in one or two sentences.\` |

## Tags

| Name | Description |
| --- | --- |
| items | The things this API manages |

Every folder under \`3-endpoints/\` is a tag and must be listed here.

## Security

| Name | Type | Scheme | In | Header | Description |
| --- | --- | --- | --- | --- | --- |
| bearerAuth | http | bearer | - | - | Access token for the caller |
| subscriptionKey | apiKey | - | header | Ocp-Apim-Subscription-Key | Gateway subscription key, one per calling application |

## Standard Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| X-Request-ID | string | N | format:uuid | Correlation id chosen by the caller, new for every attempt; echoed back in the response and in error bodies |
| Idempotency-Key | string | N | 1..64 | Chosen by the caller for an operation that creates or changes data, and kept the same on every retry. Required on those operations |

## Standard Error Responses

| Status | Schema | Description |
| --- | --- | --- |
| 400 | ErrorResponse | The request is malformed: unreadable JSON, wrong types, or a missing required header |
| 401 | ErrorResponse | The access token or subscription key is missing, expired or invalid |
| 403 | ErrorResponse | The caller may not perform this operation on this record |
| 404 | ErrorResponse | The record does not exist, or the caller may not see it |
| 409 | ErrorResponse | The request conflicts with the current state of the record |
| 422 | ErrorResponse | The request is well formed but breaks a business rule; see the operation's Validation Errors |
| 429 | ErrorResponse | Too many requests; retry after the number of seconds in the Retry-After header |
| 500 | ErrorResponse | Something went wrong on the server; retry later with the same Idempotency-Key |

## Paging

List operations return one page at a time: an \`items\` array and a \`paging\` object (\`PageInfo\`). Pages are numbered from 1.

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| page | integer | N | min:1, default:1 | Page number, starting at 1 |
| pageSize | integer | N | 1..100, default:20 | Number of items per page |
`;

const ERRORS = `# Errors

Every error response uses the same body, based on problem details (RFC 9457).

## Schemas

#### ErrorResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| type | string | Y | format:uri | Identifies the kind of problem; links to its documentation | https://api.example.com/problems/validation |
| title | string | Y | max:200 | Short, human-readable summary of the problem | The request breaks one or more business rules |
| status | integer | Y | 400..599 | HTTP status code, repeated for convenience | 422 |
| requestId | string | Y | format:uuid | The X-Request-ID of the call, for support | 3f2b8c1e-5d47-4a9e-9c61-2b7f0e4d8a10 |
| errors | ErrorDetail[] | N |  | One entry per problem found; present for 400 and 422 | |

#### ErrorDetail

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| code | string | Y | pattern:/^[A-Z][A-Z0-9_]*$/ | Stable, machine-readable code; listed in each operation's Validation Errors | NAME_REQUIRED |
| field | string | N |  | Path of the request field the problem is about, when there is one | name |
| message | string | Y | max:500 | Text that can be shown to the person using the calling application | Please enter a name. |
`;

const SCHEMAS = `# Schemas

<!-- Schemas used by more than one operation. A schema used by one operation stays in its endpoint file. -->

#### PageInfo

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| page | integer | Y | min:1 | This page's number | 1 |
| pageSize | integer | Y | 1..100 | Items per page, as requested | 20 |
| totalItems | integer | Y | min:0 | Number of items across all pages | 47 |
| totalPages | integer | Y | min:0 | Number of pages; 0 when there are no items | 3 |
`;

/**
 * The files of a new API folder, as `combspec init` writes them: the endpoint template,
 * the shared files and one sample endpoint. Together they validate and generate cleanly.
 */
export function starterFiles(title: string, layout: Layout = "numbered"): SourceFile[] {
  const f = layoutFolders(layout);
  const { tag, operationId } = STARTER_ENDPOINT;
  return [
    { path: `${f.templates}endpoint-template.md`, text: ENDPOINT_TEMPLATE },
    { path: `${f.shared}conventions.md`, text: conventions(title) },
    { path: `${f.shared}errors.md`, text: ERRORS },
    { path: `${f.shared}schemas.md`, text: SCHEMAS },
    { path: `${f.endpoints}${tag}/${operationId}.md`, text: fillTemplate(ENDPOINT_TEMPLATE, { tag, operationId }) },
  ];
}
