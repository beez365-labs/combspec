# listMyBookings

## General

|  |  |
| --- | --- |
| **Tag** | `bookings` |
| **OperationId** | `listMyBookings` |
| **Verb** | `GET` |
| **URL** | `/bookings` |
| **Summary** | `List my bookings` |
| **Description** | `Lists the signed-in staff member's own bookings, newest start time first, optionally filtered by status and by a time window.` |

## Access Restrictions

Any signed-in Contoso staff member may call this operation. Only bookings the caller organised are returned, whatever roles they hold; administrators use reporting tools to see other people's bookings.

## Request

### Path Parameters

None.

### Query Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| status | $ref:BookingStatus[] | N |  | Only bookings with one of these statuses; repeat the parameter for more than one |
| from | string | N | format:date-time | Only bookings that end after this time |
| to | string | N | format:date-time | Only bookings that start before this time |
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
| 200 | listMyBookingsResponse | One page of the caller's bookings |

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

#### listMyBookingsResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| items | Booking[] | Y | max:100 | The bookings on this page | |
| paging | PageInfo | Y |  | Where this page sits in the full list | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Booking
- PageInfo
- BookingStatus

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | TIME_WINDOW_INVALID | to | The "to" time must be after the "from" time. | Both `from` and `to` are given and `to` is the same as or earlier than `from` |

## Sample Data

### Request Example

None.

### Success Response Example

```json
{
  "items": [
    {
      "bookingId": "B-10442",
      "roomId": "R-0217",
      "title": "Quarterly planning",
      "startTime": "2027-02-03T09:00:00+11:00",
      "endTime": "2027-02-03T10:30:00+11:00",
      "attendeeCount": 6,
      "status": "CONFIRMED",
      "organiserEmail": "ana.silva@contoso.example",
      "createdAt": "2027-01-20T14:05:12+11:00",
      "checkedInAt": null,
      "cancelledAt": null
    },
    {
      "bookingId": "B-10398",
      "roomId": "R-0045",
      "title": "Focus time",
      "startTime": "2027-01-28T09:00:00+11:00",
      "endTime": "2027-01-28T17:00:00+11:00",
      "attendeeCount": 1,
      "status": "CANCELLED",
      "organiserEmail": "ana.silva@contoso.example",
      "createdAt": "2027-01-15T10:22:03+11:00",
      "checkedInAt": null,
      "cancelledAt": "2027-01-27T16:40:18+11:00"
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
  "requestId": "5e81d3a2-0c6f-4b97-a4e8-1d2f3c9b7e05",
  "errors": [
    {
      "code": "TIME_WINDOW_INVALID",
      "field": "to",
      "message": "The \"to\" time must be after the \"from\" time."
    }
  ]
}
```
