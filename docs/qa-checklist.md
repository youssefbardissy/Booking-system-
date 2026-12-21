# Manual QA checklist

Run this against the live site, not localhost. Write **Pass** or **Fail** in the Result column only after doing the step. Open a `bug` issue for every fail and put its number in Notes.

| | |
|---|---|
| Live URL | |
| Tested by | |
| Date | |
| Commit | |
| Browser / phone | |

Use tomorrow's date for the bookings unless a step says otherwise. The demo accounts are in the [README](../README.md). On the free plan the database resets when the service restarts or sleeps, so do the whole list in one sitting.

## Accounts

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 1 | Open the live URL while signed out | The sign-in page appears | | |
| 2 | Sign in as the student with a wrong password | "Wrong email or password" | | |
| 3 | Register a new account | Signed in, role shown is `student` | | |
| 4 | Register again with the same email | "An account with this email already exists" | | |
| 5 | Sign in as the student, then refresh the page | Still signed in | | |
| 6 | As the student, open `/admin` | Sent back to the rooms page | | |

## Finding a room

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 7 | Filter by building, type and minimum seats | Only matching rooms are listed | | |
| 8 | Set minimum seats to 1000 | "No rooms match these filters." | | |
| 9 | Open a room | Timeline and booking form appear | | |

## Booking

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 10 | As the student, book A-101, 10:00 to 11:00 | Confirmed instantly and shown on the timeline | | |
| 11 | On the rooms page choose the same date, 10:00 to 11:00 | A-101 shows **Taken** | | |
| 12 | Book A-101, 10:30 to 11:30 | "That room is already booked for part of this time" | | |
| 13 | Book A-101, 11:00 to 12:00 | Accepted: back-to-back is allowed | | |
| 14 | Book A-102, 08:00 to 13:00 | "A booking cannot be longer than 4 hours" | | |
| 15 | After 08:30 Cairo time, book today 08:00 to 09:00 | "You cannot book a time in the past" (also proves `TZ` is set) | | |
| 16 | Book Main Hall, 10:00 to 11:00 | "Request sent. An admin will review it." | | |
| 17 | In My bookings, cancel the booking from step 13 | Moves to History as cancelled | | |

## Admin

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 18 | Sign in as the admin and open Admin | Four numbers and the pending hall request appear | | |
| 19 | Approve the hall request | Leaves the pending list, shows approved in Recent bookings | | |
| 20 | Add a room, then edit its seats | Both changes show in the table | | |
| 21 | Add a room named A-101 | "A room with that name exists" | | |
| 22 | Disable the new room, then sign in as the student | The room is not listed | | |

## Site

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 23 | Open `/api/health` | `{"ok":true}` | | |
| 24 | Open `/bookings` directly in the address bar while signed in | My bookings loads, no 404 | | |
| 25 | Open the site on a phone and make one booking | Everything is readable and can be tapped | | |
