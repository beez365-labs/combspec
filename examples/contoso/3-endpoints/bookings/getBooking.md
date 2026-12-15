# getBooking

## General

|  |  |
| --- | --- |
| **Tag** | `bookings` |
| **OperationId** | `getBooking` |
| **Verb** | `GET` |
| **URL** | `/bookings/{bookingId}` |
| **Summary** | `Get one booking` |
| **Description** | `Returns one booking with its current status.` |

## Access Restrictions

The organiser of the booking may read it. Staff with the Workplace Administrator role may read any booking. For anyone else the booking is treated as not existing (404), so the API does not reveal which booking ids are in use.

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

### Body

None.

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | getBookingResponse | The booking |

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

#### getBookingResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| booking | Booking | Y |  | The booking | |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail
- Booking

## Validation Errors

None.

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

None.
