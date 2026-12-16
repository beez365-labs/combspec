# cancelBooking

## General

|  |  |
| --- | --- |
| **Tag** | `bookings` |
| **OperationId** | `cancelBooking` |
| **Verb** | `POST` |
| **URL** | `/bookings/{bookingId}/cancellation` |
| **Summary** | `Cancel a booking` |
| **Description** | `Cancels a confirmed booking so the space can be booked by someone else. The booking is kept, with status CANCELLED and the reason, for workplace reporting.` |

## Access Restrictions

The organiser of the booking may cancel it. Staff with the Workplace Administrator role may cancel any booking, for example when a room is closed at short notice. For anyone else the booking is treated as not existing (404).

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
| Idempotency-Key | string | Y | 1..64 | Same value on every retry of this cancellation |

### Body

- schema: `cancelBookingRequest`
- contentType: `application/json`
- required: `Y`

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | cancelBookingResponse | The booking, now cancelled |

### Standard Error Responses

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 429 Too Many Requests
- 500 Internal Server Error

## Contract Schemas

### Request Wrapper

#### cancelBookingRequest

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| reason | $ref:CancellationReason | Y |  | Why the booking is cancelled | PLANS_CHANGED |
| note | string | N | max:500 | More detail; required when the reason is `OTHER` | Workshop moved to March |

### Response Wrapper

#### cancelBookingResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| booking | Booking | Y |  | The booking, with status `CANCELLED` | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Booking
- CancellationReason

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | BOOKING_NOT_CANCELLABLE | - | This booking has already ended, been cancelled or been released. | The booking's status is not `CONFIRMED` or `CHECKED_IN`, or its end time has passed |
| 422 | NOTE_REQUIRED | note | Please say why you are cancelling. | `reason` is `OTHER` and `note` is missing or blank |

## Sample Data

### Request Example

```json
{
  "reason": "PLANS_CHANGED",
  "note": "Workshop moved to March"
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
    "status": "CANCELLED",
    "organiserEmail": "ana.silva@contoso.example",
    "createdAt": "2027-01-20T14:05:12+11:00",
    "checkedInAt": null,
    "cancelledAt": "2027-02-01T17:12:45+11:00"
  }
}
```

### Validation Error Example

```json
{
  "type": "https://api.contoso.example/problems/validation",
  "title": "The request breaks one or more business rules",
  "status": 422,
  "requestId": "07d6b2f9-4e1a-4c83-9f50-a3b8e2d1c764",
  "errors": [
    {
      "code": "NOTE_REQUIRED",
      "field": "note",
      "message": "Please say why you are cancelling."
    }
  ]
}
```
