# Contoso Workspace Bookings API (sample)

A complete, fictional API written in the Combspec format. Contoso staff find meeting rooms, desks and phone booths, book them, move or cancel bookings, and check in when they arrive.

It is the reference for the format (`docs/format-spec.md`) and the test set for the tool: it must always validate cleanly.

| File | What it holds |
| --- | --- |
| `1-templates/endpoint-template.md` | This API's endpoint template |
| `2-shared/conventions.md` | API details, tags, security, standard headers, standard error responses, paging |
| `2-shared/errors.md` | `ErrorResponse` and `ErrorDetail` |
| `2-shared/enums.md` | `RoomType`, `BookingStatus`, `CancellationReason` |
| `2-shared/schemas.md` | `Room`, `Booking`, `PageInfo` |
| `3-endpoints/rooms/` | `listRooms`, `getRoom`, `listRoomAvailability` |
| `3-endpoints/bookings/` | `createBooking`, `getBooking`, `listMyBookings`, `changeBookingTime`, `cancelBooking`, `checkInBooking` |
| `openapi.yaml`, `openapi.json` | The OpenAPI 3.0.3 document `combspec generate` writes from these files. A test fails if they are out of date |

What the set exercises: GET, POST and PATCH; actions named as nouns (`POST /bookings/{bookingId}/cancellation`); path, query (including enum arrays) and header parameters; paging; a POST with no body (`checkInBooking`); an endpoint-local schema (`AvailabilitySlot`); validation errors with and without a field; nullable and read-only fields.

Contoso is a fictional company. Any resemblance to a real API is unintended.
