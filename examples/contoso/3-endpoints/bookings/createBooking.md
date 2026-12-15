# createBooking

## General

|  |  |
| --- | --- |
| **Tag** | `bookings` |
| **OperationId** | `createBooking` |
| **Verb** | `POST` |
| **URL** | `/bookings` |
| **Summary** | `Book a space` |
| **Description** | `Books a room, desk or booth for the signed-in staff member for one period on one day. The booking is confirmed straight away; the organiser must check in within 15 minutes of the start time or the space is released.` |

## Access Restrictions

Any signed-in Contoso staff member may book a space for themselves. The organiser is always the signed-in staff member; booking on someone else's behalf is not supported in this version.

## Request

### Path Parameters

None.

### Query Parameters

None.

### Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| Authorization | string | Y |  | `Bearer` followed by the staff member's access token |
| Ocp-Apim-Subscription-Key | string | Y |  | Gateway subscription key for the calling application |
| X-Request-ID | string | N | format:uuid | Correlation id, new for every attempt; echoed back |
| Idempotency-Key | string | Y | 1..64 | Same value on every retry of this booking, so a retry never books twice |

### Body

- schema: `createBookingRequest`
- contentType: `application/json`
- required: `Y`

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 201 | createBookingResponse | The booking was made and is confirmed |

### Standard Error Responses

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found: the space does not exist
- 409 Conflict: the space is no longer free for that period
- 429 Too Many Requests
- 500 Internal Server Error

## Contract Schemas

### Request Wrapper

#### createBookingRequest

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| roomId | string | Y | pattern:/^R-[0-9]{4}$/ | The space to book | R-0217 |
| title | string | Y | 1..120 | What the booking is for, shown on the room's screen | Quarterly planning |
| startTime | string | Y | format:date-time | Start, with time zone offset; on a 15-minute boundary | 2027-02-03T09:00:00+11:00 |
| endTime | string | Y | format:date-time | End, with time zone offset; on a 15-minute boundary, same day as the start | 2027-02-03T10:30:00+11:00 |
| attendeeCount | integer | Y | 1..200 | Number of people expected, including the organiser | 6 |

### Response Wrapper

#### createBookingResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| booking | Booking | Y |  | The new booking, with status `CONFIRMED` | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Booking

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | START_IN_PAST | startTime | The start time must be in the future. | `startTime` is now or earlier |
| 422 | BOOKING_TOO_FAR_AHEAD | startTime | Spaces can be booked up to 90 days ahead. | `startTime` is more than 90 days from now |
| 422 | NOT_ON_QUARTER_HOUR | startTime | Start and end times must be on the hour or at 15, 30 or 45 minutes past. | `startTime` or `endTime` is not on a 15-minute boundary (reported once, against `startTime`) |
| 422 | END_BEFORE_START | endTime | The end time must be after the start time. | `endTime` is the same as or earlier than `startTime` |
| 422 | BOOKING_TOO_LONG | endTime | A booking can be at most 8 hours, on one day. | The period is longer than 8 hours, or crosses midnight in the office's time zone |
| 422 | OUTSIDE_OPENING_HOURS | startTime | The office is closed for some or all of that time. | Any part of the period falls outside the office's opening hours |
| 422 | TOO_MANY_ATTENDEES | attendeeCount | This space holds fewer people than that. | `attendeeCount` is greater than the space's capacity |

## Sample Data

### Request Example

```json
{
  "roomId": "R-0217",
  "title": "Quarterly planning",
  "startTime": "2027-02-03T09:00:00+11:00",
  "endTime": "2027-02-03T10:30:00+11:00",
  "attendeeCount": 6
}
```

### Success Response Example

```json
{
  "booking": {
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
      "code": "END_BEFORE_START",
      "field": "endTime",
      "message": "The end time must be after the start time."
    },
    {
      "code": "TOO_MANY_ATTENDEES",
      "field": "attendeeCount",
      "message": "This space holds fewer people than that."
    }
  ]
}
```
