# listRooms

## General

|  |  |
| --- | --- |
| **Tag** | `rooms` |
| **OperationId** | `listRooms` |
| **Verb** | `GET` |
| **URL** | `/rooms` |
| **Summary** | `Find rooms, desks and booths` |
| **Description** | `Lists the spaces that can be booked, filtered by office, type, size and equipment. Used to choose a space before checking when it is free.` |

## Access Restrictions

Any signed-in Contoso staff member may call this operation. Every bookable space is returned; spaces that are closed for maintenance are left out.

## Request

### Path Parameters

None.

### Query Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| site | string | N | max:50 | Only spaces in this office, for example `Sydney` |
| type | $ref:RoomType | N |  | Only spaces of this type |
| minCapacity | integer | N | 1..200 | Only spaces that hold at least this many people |
| feature | string[] | N |  | Only spaces that have all of these features; repeat the parameter for more than one |
| page | integer | N | min:1, default:1 | Page number, starting at 1 |
| pageSize | integer | N | 1..100, default:20 | Number of items per page |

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
| 200 | listRoomsResponse | One page of matching spaces, sorted by site, floor and name |

### Standard Error Responses

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 429 Too Many Requests
- 500 Internal Server Error

## Contract Schemas

### Request Wrapper

None.

### Response Wrapper

#### listRoomsResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| items | Room[] | Y | max:100 | The spaces on this page | |
| paging | PageInfo | Y |  | Where this page sits in the full list | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Room
- PageInfo
- RoomType

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | UNKNOWN_SITE | site | There is no Contoso office with that name. | `site` is given and is not one of Contoso's offices |

## Sample Data

### Request Example

None.

### Success Response Example

```json
{
  "items": [
    {
      "roomId": "R-0217",
      "name": "Harbour View",
      "type": "MEETING_ROOM",
      "site": "Sydney",
      "floor": 12,
      "capacity": 8,
      "features": ["screen", "whiteboard", "video-conferencing"]
    },
    {
      "roomId": "R-0231",
      "name": "Bridge",
      "type": "MEETING_ROOM",
      "site": "Sydney",
      "floor": 12,
      "capacity": 10,
      "features": ["screen", "video-conferencing"]
    }
  ],
  "paging": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 2,
    "totalPages": 1
  }
}
```

### Validation Error Example

```json
{
  "type": "https://api.contoso.example/problems/validation",
  "title": "The request breaks one or more business rules",
  "status": 422,
  "requestId": "3f2b8c1e-5d47-4a9e-9c61-2b7f0e4d8a10",
  "errors": [
    {
      "code": "UNKNOWN_SITE",
      "field": "site",
      "message": "There is no Contoso office with that name."
    }
  ]
}
```
