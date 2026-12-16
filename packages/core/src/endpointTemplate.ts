/**
 * The built-in endpoint template: what `combspec template` prints and `combspec init`
 * copies into an API's 1-templates/ folder. `{tag}` and `{operationId}` are placeholders;
 * once they are filled in (see fillTemplate), the file passes validation against the
 * shared files `combspec init` creates.
 *
 * examples/contoso/1-templates/endpoint-template.md is a copy of this text; a test keeps
 * the two the same. Source of truth for the rules: docs/format-spec.md.
 */
export const ENDPOINT_TEMPLATE = `# {operationId}

<!--
Combspec endpoint template. One file per API operation, named after its operationId,
in the tag's folder under 3-endpoints/. \`combspec add <tag>/<operationId>\` fills in
the tag and the operationId; as it stands after that, the file passes \`combspec validate\`.

Keep every heading, once, in this order. Write "None." under a heading that does
not apply. Comments like this one are ignored by Combspec and hidden when the file
is rendered, so you can delete them or keep them. Full rules:
https://github.com/beez365-labs/combspec/blob/main/docs/format-spec.md
-->

## General

|  |  |
| --- | --- |
| **Tag** | \`{tag}\` |
| **OperationId** | \`{operationId}\` |
| **Verb** | \`GET\` |
| **URL** | \`/{tag}/{id}\` |
| **Summary** | \`A few words, no full stop\` |
| **Description** | \`The business operation, in plain language: who calls it, when, and what is true afterwards.\` |

<!-- Verb: GET, POST, PUT, PATCH or DELETE. URL: starts with /, no base path, path parameters in {braces}. -->

## Access Restrictions

Who may call this operation, and which records they can see or change.

## Request

### Path Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| id | string | Y |  | What the id identifies |

<!-- One row for every {name} in the URL. Path parameters are always required. -->

### Query Parameters

None.

<!-- Same columns as Path Parameters. Types: string, integer, number, boolean, $ref:EnumName, or an array such as string[]. -->

### Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| Authorization | string | Y |  | \`Bearer\` followed by the caller's access token |
| Ocp-Apim-Subscription-Key | string | Y |  | Gateway subscription key for the calling application |
| X-Request-ID | string | N | format:uuid | Correlation id, new for every attempt; echoed back |

<!-- Headers are matched against 2-shared/conventions.md: security schemes, then Standard Headers. Add Idempotency-Key (Required Y) on operations that create or change data. -->

### Body

None.

<!--
For POST, PUT and PATCH, replace "None." with:
- schema: \`{operationId}Request\`
- contentType: \`application/json\`
- required: \`Y\`
and add the {operationId}Request table under Request Wrapper.
-->

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | {operationId}Response | What the caller gets back |

<!-- Use - as the Schema for a response with no body, such as 204. -->

### Standard Error Responses

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 429 Too Many Requests
- 500 Internal Server Error

<!-- Each status must be listed under Standard Error Responses in 2-shared/conventions.md. -->

## Contract Schemas

### Request Wrapper

None.

### Response Wrapper

#### {operationId}Response

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| id | string | Y |  | What the field holds | example |

<!-- Types: string, integer, number, boolean, SchemaName, $ref:EnumName, or an array such as Room[]. Constraints: min:N, max:N, N..M, format:F, pattern:/regex/, default:V, nullable, readOnly. -->

### Endpoint-Local Schemas

None.

<!-- Structures used only by this operation, each under its own #### SchemaName heading with the same table. Names must be unique across the API. -->

### Shared References

- ErrorResponse
- ErrorDetail

<!-- Every shared schema and enum this file uses, after the two error schemas. -->

## Validation Errors

None.

<!--
The business rules, written as errors, with the exact message the caller sees.
Replace "None." with a table with the columns Status, Code, Field, Message, Condition.
Status is usually 422; Code is SCREAMING_SNAKE_CASE; Field is the request field, or - .
-->

## Sample Data

### Request Example

None.

<!-- Required when Body is not "None.": one fenced json block that matches {operationId}Request. -->

### Success Response Example

\`\`\`json
{ "id": "example" }
\`\`\`

### Validation Error Example

None.

<!-- Required when Validation Errors has rows: one fenced json block in the shared ErrorResponse shape. -->
`;

/** Fills the template's `{tag}` and `{operationId}` placeholders. Other braces, such as `{id}` in a URL, are left alone. */
export function fillTemplate(template: string, values: { tag: string; operationId: string }): string {
  return template.replaceAll("{tag}", values.tag).replaceAll("{operationId}", values.operationId);
}
