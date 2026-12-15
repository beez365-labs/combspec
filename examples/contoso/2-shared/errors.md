# Errors

Every error response uses the same body, based on problem details (RFC 9457).

## Schemas

#### ErrorResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| type | string | Y | format:uri | Identifies the kind of problem; links to its documentation | https://api.contoso.example/problems/validation |
| title | string | Y | max:200 | Short, human-readable summary of the problem | The request breaks one or more business rules |
| status | integer | Y | 400..599 | HTTP status code, repeated for convenience | 422 |
| requestId | string | Y | format:uuid | The X-Request-ID of the call, for support | 3f2b8c1e-5d47-4a9e-9c61-2b7f0e4d8a10 |
| errors | ErrorDetail[] | N |  | One entry per problem found; present for 400 and 422 | |

#### ErrorDetail

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| code | string | Y | pattern:/^[A-Z][A-Z0-9_]*$/ | Stable, machine-readable code; listed in each operation's Validation Errors | START_IN_PAST |
| field | string | N |  | Path of the request field the problem is about, when there is one | startTime |
| message | string | Y | max:500 | Text that can be shown to the person using the calling application | The start time must be in the future. |
