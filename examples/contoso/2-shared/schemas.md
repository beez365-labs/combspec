# Schemas

#### Room

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| roomId | string | Y | pattern:/^R-[0-9]{4}$/ | Contoso's id for the room, desk or booth | R-0217 |
| name | string | Y | max:100 | Name shown on the door or desk sign | Harbour View |
| type | $ref:RoomType | Y |  | What kind of space it is | MEETING_ROOM |
| site | string | Y | max:50 | Office the space is in | Sydney |
| floor | integer | Y | -5..100 | Floor number; ground floor is 0 | 12 |
| capacity | integer | Y | 1..200 | Number of people the space holds | 8 |
| features | string[] | N |  | Equipment in the space, for example a screen or whiteboard | screen; whiteboard; video-conferencing |

#### Booking

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| bookingId | string | Y | pattern:/^B-[0-9]{5}$/ | Contoso's id for the booking | B-10442 |
| roomId | string | Y | pattern:/^R-[0-9]{4}$/ | The room, desk or booth that is booked | R-0217 |
| title | string | Y | 1..120 | What the booking is for, shown on the room's screen | Quarterly planning |
| startTime | string | Y | format:date-time | When the booking starts, with time zone offset | 2027-02-03T09:00:00+11:00 |
| endTime | string | Y | format:date-time | When the booking ends, with time zone offset | 2027-02-03T10:30:00+11:00 |
| attendeeCount | integer | Y | 1..200 | Number of people expected, including the organiser | 6 |
| status | $ref:BookingStatus | Y |  | Where the booking is in its life | CONFIRMED |
| organiserEmail | string | Y | format:email, readOnly | Email of the staff member who made the booking | ana.silva@contoso.example |
| createdAt | string | Y | format:date-time, readOnly | When the booking was made | 2027-01-20T14:05:12+11:00 |
| checkedInAt | string | N | format:date-time, nullable, readOnly | When the organiser checked in, if they have | |
| cancelledAt | string | N | format:date-time, nullable, readOnly | When the booking was cancelled, if it was | |

#### PageInfo

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| page | integer | Y | min:1 | This page's number | 1 |
| pageSize | integer | Y | 1..100 | Items per page, as requested | 20 |
| totalItems | integer | Y | min:0 | Number of items across all pages | 47 |
| totalPages | integer | Y | min:0 | Number of pages; 0 when there are no items | 3 |
