# getRoom

## General

|  |  |
| --- | --- |
| **Tag** | `rooms` |
| **OperationId** | `getRoom` |
| **Verb** | `GET` |
| **URL** | `/rooms/{roomId}` |
| **Summary** | `Get one room, desk or booth` |
| **Description** | `Returns the details of one bookable space: where it is, how many people it holds and what equipment it has.` |

## Access Restrictions

Any signed-in Contoso staff member may call this operation for any space, including spaces that are closed for maintenance.

## Request

### Path Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| roomId | string | Y | pattern:/^R-[0-9]{4}$/ | Contoso's id for the space |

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
| 200 | getRoomResponse | The space |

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

#### getRoomResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| room | Room | Y |  | The space | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Room

## Validation Errors

None.

## Sample Data

### Request Example

None.

### Success Response Example

```json
{
  "room": {
    "roomId": "R-0217",
    "name": "Harbour View",
    "type": "MEETING_ROOM",
    "site": "Sydney",
    "floor": 12,
    "capacity": 8,
    "features": ["screen", "whiteboard", "video-conferencing"]
  }
}
```

### Validation Error Example

None.
