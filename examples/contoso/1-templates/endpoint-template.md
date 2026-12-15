# {operationId}

## General

|  |  |
| --- | --- |
| **Tag** | `{tag}` |
| **OperationId** | `{operationId}` |
| **Verb** | `GET` |
| **URL** | `/path/{id}` |
| **Summary** | `A few words, no full stop` |
| **Description** | `The business operation, in plain language.` |

## Access Restrictions

Who may call this operation, and which records they can see or change.

## Request

### Path Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| id | string | Y |  | What the id identifies |

### Query Parameters

None.

### Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| Authorization | string | Y |  | `Bearer` followed by the staff member's access token |
| Ocp-Apim-Subscription-Key | string | Y |  | Gateway subscription key for the calling application |
| X-Request-ID | string | N | format:uuid | Correlation id, new for every attempt; echoed back |

### Body

None.

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | {operationId}Response | What the caller gets back |

### Standard Error Responses

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 429 Too Many Requests
- 500 Internal Server Error

## Contract Schemas

### Request Wrapper

None.

### Response Wrapper

#### {operationId}Response

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| id | string | Y |  | What the field holds | example |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail

## Validation Errors

None.

## Sample Data

### Request Example

None.

### Success Response Example

```json
{ "id": "example" }
```

### Validation Error Example

None.
