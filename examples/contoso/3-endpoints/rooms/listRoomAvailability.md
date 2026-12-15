# listRoomAvailability

## General

|  |  |
| --- | --- |
| **Tag** | `rooms` |
| **OperationId** | `listRoomAvailability` |
| **Verb** | `GET` |
| **URL** | `/rooms/{roomId}/availability` |
| **Summary** | `See when a space is free` |
| **Description** | `Returns the free time slots for one space on one day, within the office's opening hours, so the caller can offer only times that can be booked.` |

## Access Restrictions

Any signed-in Contoso staff member may call this operation. The free slots are returned without saying who holds the other bookings.

## Request

### Path Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| roomId | string | Y | pattern:/^R-[0-9]{4}$/ | Contoso's id for the space |

### Query Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| date | string | Y | format:date | The day to check, in the office's local time zone |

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
| 200 | listRoomAvailabilityResponse | The free slots for that day, in time order; empty when the space is fully booked or the office is closed |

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

#### listRoomAvailabilityResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| roomId | string | Y | pattern:/^R-[0-9]{4}$/ | The space that was checked | R-0217 |
| date | string | Y | format:date | The day that was checked | 2027-02-03 |
| timeZone | string | Y | max:50 | The office's time zone, as an IANA name | Australia/Sydney |
| freeSlots | AvailabilitySlot[] | Y |  | Free periods within opening hours | |

### Endpoint-Local Schemas

#### AvailabilitySlot

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| startTime | string | Y | format:date-time | Start of the free period | 2027-02-03T08:00:00+11:00 |
| endTime | string | Y | format:date-time | End of the free period | 2027-02-03T09:00:00+11:00 |

### Shared References

- ErrorResponse
- ErrorDetail

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | DATE_IN_PAST | date | Choose today or a later day. | `date` is before today in the office's time zone |
| 422 | DATE_TOO_FAR_AHEAD | date | Spaces can be booked up to 90 days ahead. | `date` is more than 90 days after today |

## Sample Data

### Request Example

None.

### Success Response Example

```json
{
  "roomId": "R-0217",
  "date": "2027-02-03",
  "timeZone": "Australia/Sydney",
  "freeSlots": [
    { "startTime": "2027-02-03T08:00:00+11:00", "endTime": "2027-02-03T09:00:00+11:00" },
    { "startTime": "2027-02-03T10:30:00+11:00", "endTime": "2027-02-03T14:00:00+11:00" },
    { "startTime": "2027-02-03T15:30:00+11:00", "endTime": "2027-02-03T18:00:00+11:00" }
  ]
}
```

### Validation Error Example

```json
{
  "type": "https://api.contoso.example/problems/validation",
  "title": "The request breaks one or more business rules",
  "status": 422,
  "requestId": "9a0c2e47-1b3d-4f6a-8e25-7c4d1f9b0a63",
  "errors": [
    {
      "code": "DATE_TOO_FAR_AHEAD",
      "field": "date",
      "message": "Spaces can be booked up to 90 days ahead."
    }
  ]
}
```
