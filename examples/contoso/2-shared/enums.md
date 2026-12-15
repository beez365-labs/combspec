# Enums

#### RoomType

| Value | Description |
| --- | --- |
| MEETING_ROOM | A closed room for meetings, with a capacity of two or more |
| DESK | A single desk in an open-plan area |
| PHONE_BOOTH | A small closed booth for one person, for calls |

#### BookingStatus

| Value | Description |
| --- | --- |
| CONFIRMED | Booked and not yet started |
| CHECKED_IN | The person who booked has arrived and checked in |
| CANCELLED | Cancelled by the person who booked, or by a workplace administrator |
| RELEASED | Not checked in within 15 minutes of the start time, so the space was given back |

#### CancellationReason

| Value | Description |
| --- | --- |
| PLANS_CHANGED | The meeting or event is no longer happening |
| SPACE_UNSUITABLE | The room or desk did not suit, for example missing equipment |
| BOOKED_ELSEWHERE | Another space was booked instead |
| OTHER | Any other reason; a note is expected |
