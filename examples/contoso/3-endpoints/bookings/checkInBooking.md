# checkInBooking

## General

|  |  |
| --- | --- |
| **Tag** | `bookings` |
| **OperationId** | `checkInBooking` |
| **Verb** | `POST` |
| **URL** | `/bookings/{bookingId}/check-in` |
| **Summary** | `Check in to a booking` |
| **Description** | `Records that the organiser has arrived. Check-in opens 15 minutes before the start time and closes 15 minutes after it; a booking not checked in by then is released so others can use the space.` |

## Access Restrictions

Only the organiser of the booking may check in. For anyone else the booking is treated as not existing (404).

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
| Idempotency-Key | string | Y | 1..64 | Same value on every retry of this check-in |

### Body

None.

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | checkInBookingResponse | The booking, now checked in |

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

#### checkInBookingResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| booking | Booking | Y |  | The booking, with status `CHECKED_IN` | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Booking

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | CHECK_IN_NOT_OPEN | - | You can check in from 15 minutes before the start time. | It is more than 15 minutes before the start time |
| 422 | CHECK_IN_CLOSED | - | Check-in has closed and the space has been released. | It is more than 15 minutes after the start time, or the status is `RELEASED` |
| 422 | BOOKING_NOT_CONFIRMED | - | Only confirmed bookings can be checked in. | The status is `CANCELLED` |

comment: a second check-in on a `CHECKED_IN` booking returns 200 with the booking unchanged, so a lost response can be retried safely even without the Idempotency-Key.

## Sample Data

### Request Example

None.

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
    "status": "CHECKED_IN",
    "organiserEmail": "ana.silva@contoso.example",
    "createdAt": "2027-01-20T14:05:12+11:00",
    "checkedInAt": "2027-02-03T08:56:40+11:00",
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
  "requestId": "b2e5c08d-6f3a-4d19-8a72-5c0e9f4b1d36",
  "errors": [
    {
      "code": "CHECK_IN_NOT_OPEN",
      "message": "You can check in from 15 minutes before the start time."
    }
  ]
}
```
