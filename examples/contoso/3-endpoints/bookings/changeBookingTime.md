# changeBookingTime

## General

|  |  |
| --- | --- |
| **Tag** | `bookings` |
| **OperationId** | `changeBookingTime` |
| **Verb** | `PATCH` |
| **URL** | `/bookings/{bookingId}` |
| **Summary** | `Move a booking to another time` |
| **Description** | `Changes the start and end time of a confirmed booking, keeping the same space. The new period must be free; the booking's own current period counts as free, so a meeting can be extended.` |

## Access Restrictions

Only the organiser of the booking may change it. For anyone else the booking is treated as not existing (404).

## Request

### Path Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| bookingId | string | Y | pattern:/^B-[0-9]{5}$/ | Contoso's id for the booking |

### Query Parameters

None.

### Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| Authorization | string | Y |  | `Bearer` followed by the staff member's access token |
| Ocp-Apim-Subscription-Key | string | Y |  | Gateway subscription key for the calling application |
| X-Request-ID | string | N | format:uuid | Correlation id, new for every attempt; echoed back |
| Idempotency-Key | string | Y | 1..64 | Same value on every retry of this change |

### Body

- schema: `changeBookingTimeRequest`
- contentType: `application/json`
- required: `Y`

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | changeBookingTimeResponse | The booking with its new times |

### Standard Error Responses

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 409 Conflict: the space is not free for the new period
- 429 Too Many Requests
- 500 Internal Server Error

## Contract Schemas

### Request Wrapper

#### changeBookingTimeRequest

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| startTime | string | Y | format:date-time | New start, with time zone offset; on a 15-minute boundary | 2027-02-03T09:30:00+11:00 |
| endTime | string | Y | format:date-time | New end, with time zone offset; on a 15-minute boundary, same day as the start | 2027-02-03T11:00:00+11:00 |

### Response Wrapper

#### changeBookingTimeResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| booking | Booking | Y |  | The booking with its new times | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Booking

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | BOOKING_NOT_CHANGEABLE | - | Only confirmed bookings that have not started can be moved. | The booking's status is not `CONFIRMED`, or its current start time has passed |
| 422 | START_IN_PAST | startTime | The start time must be in the future. | `startTime` is now or earlier |
| 422 | BOOKING_TOO_FAR_AHEAD | startTime | Spaces can be booked up to 90 days ahead. | `startTime` is more than 90 days from now |
| 422 | NOT_ON_QUARTER_HOUR | startTime | Start and end times must be on the hour or at 15, 30 or 45 minutes past. | `startTime` or `endTime` is not on a 15-minute boundary (reported once, against `startTime`) |
| 422 | END_BEFORE_START | endTime | The end time must be after the start time. | `endTime` is the same as or earlier than `startTime` |
| 422 | BOOKING_TOO_LONG | endTime | A booking can be at most 8 hours, on one day. | The period is longer than 8 hours, or crosses midnight in the office's time zone |
| 422 | OUTSIDE_OPENING_HOURS | startTime | The office is closed for some or all of that time. | Any part of the period falls outside the office's opening hours |

## Sample Data

### Request Example

```json
{
  "startTime": "2027-02-03T09:30:00+11:00",
  "endTime": "2027-02-03T11:00:00+11:00"
}
```

### Success Response Example

```json
{
  "booking": {
    "bookingId": "B-10442",
    "roomId": "R-0217",
    "title": "Quarterly planning",
    "startTime": "2027-02-03T09:30:00+11:00",
    "endTime": "2027-02-03T11:00:00+11:00",
    "attendeeCount": 6,
    "status": "CONFIRMED",
    "organiserEmail": "ana.silva@contoso.example",
    "createdAt": "2027-01-20T14:05:12+11:00",
    "checkedInAt": null,
    "cancelledAt": null
  }
}
```

### Validation Error Example

```json
{
  "type": "https://api.contoso.example/problems/validation",
  "title": "The request breaks one or more business rules",
  "status": 422,
  "requestId": "c47a9e13-82d0-4b5f-b6a1-0e3f5d2c8b94",
  "errors": [
    {
      "code": "BOOKING_NOT_CHANGEABLE",
      "message": "Only confirmed bookings that have not started can be moved."
    }
  ]
}
```
