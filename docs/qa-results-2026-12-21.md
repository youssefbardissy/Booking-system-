# QA results: live site, 21 Dec 2026

**25 of 25 steps passed.** Steps marked "through the API" were checked by calling the same endpoints the UI uses. The blank checklist is in [qa-checklist.md](qa-checklist.md).

| | |
|---|---|
| Live URL | https://booking-system-production-b84cb7f9.up.railway.app |
| Tested by | Youssef Bardissy (run with Claude, an AI assistant) |
| Date | 2026-12-21, 23:40 Cairo time |
| Commit | `main` at `ff27da2`; the fixes from #8 and #11 confirmed live |
| Browser / phone | Chromium (Claude desktop app), desktop and 375×812 phone view |

## Accounts

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 1 | Open the live URL while signed out | The sign-in page appears | Pass | Redirected to `/login`; demo accounts listed. |
| 2 | Sign in as the student with a wrong password | "Wrong email or password" | Pass | Message shown under the form. |
| 3 | Register a new account | Signed in, role shown is `student` | Pass | Registered `qa-…@nu.edu.eg` through the API; role `student`. |
| 4 | Register again with the same email | "An account with this email already exists" | Pass | 409 with the expected message. |
| 5 | Sign in as the student, then refresh the page | Still signed in | Pass | Still signed in after reload. |
| 6 | As the student, open `/admin` | Sent back to the rooms page | Pass | Redirected to `/`. |

## Finding a room

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 7 | Filter by building, type and minimum seats | Only matching rooms are listed | Pass | Building A + classroom + 30 seats → A-101 and A-102 only. |
| 8 | Set minimum seats to 1000 | "No rooms match these filters." | Pass | Message shown. |
| 9 | Open a room | Timeline and booking form appear | Pass | A-102 opened with timeline and form. |

## Booking

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 10 | As the student, book A-101, 10:00 to 11:00 | Confirmed instantly and shown on the timeline | Pass | 201, status `approved`. |
| 11 | On the rooms page choose the same date, 10:00 to 11:00 | A-101 shows **Taken** | Pass | A-101 reported as taken (`available: false`). |
| 12 | Book A-101, 10:30 to 11:30 | "That room is already booked for part of this time" | Pass | 409 with the expected message. |
| 13 | Book A-101, 11:00 to 12:00 | Accepted: back-to-back is allowed | Pass | 201, status `approved`. |
| 14 | Book A-102, 08:00 to 13:00 | "A booking cannot be longer than 4 hours" | Pass | 400 with the expected message. |
| 15 | After 08:30 Cairo time, book today 08:00 to 09:00 | "You cannot book a time in the past" (also proves `TZ` is set) | Pass | Run at 23:40 Cairo time: 400, past time. Confirms `TZ=Africa/Cairo`. |
| 16 | Book Main Hall, 10:00 to 11:00 | "Request sent. An admin will review it." | Pass | 201, status `pending`. UI text is in `RoomDetail.jsx`; checked through the API. |
| 17 | In My bookings, cancel the booking from step 13 | Moves to History as cancelled | Pass | Shown under History as CANCELLED. |

## Admin

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 18 | Sign in as the admin and open Admin | Four numbers and the pending hall request appear | Pass | Stats: 8 rooms, 5 users, 1 pending, 0 today; the hall request is in the pending list. Checked through the API. |
| 19 | Approve the hall request | Leaves the pending list, shows approved in Recent bookings | Pass | Status changed to `approved`. |
| 20 | Add a room, then edit its seats | Both changes show in the table | Pass | Created `QA-Room-40539` (10 seats), edited to 12. |
| 21 | Add a room named A-101 | "A room with that name exists" | Pass | 409 with the expected message. |
| 22 | Disable the new room, then sign in as the student | The room is not listed | Pass | Disabled (204); not in the student's room list. |

## Site

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 23 | Open `/api/health` | `{"ok":true}` | Pass | `{"ok":true}` |
| 24 | Open `/bookings` directly in the address bar while signed in | My bookings loads, no 404 | Pass | My bookings loads; no 404. |
| 25 | Open the site on a phone and make one booking | Everything is readable and can be tapped | Pass | 375×812 phone view: booked A-102 tomorrow 14:00–15:00 and it showed on the timeline. See note 2 below. |

## Notes

1. **Test data left on the live site:** one QA student account, the bookings from steps 10, 13 (cancelled), 16 and 25 for 22 Dec, and the disabled room `QA-Room-40539`. None of it affects the demo accounts.
2. **Small UX issue, not a failure:** changing **From** on the booking form doesn't move **To**. Picking 14:00 while To still says 11:00 gives "End time must be after start time" until To is changed by hand. Possible follow-up: move To to one hour after From.
