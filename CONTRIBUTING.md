# How we work

## Branches

- `main` is always runnable. Nobody pushes to it directly.
- Every change goes on a branch named `type/short-description`, e.g. `feature/room-search`, `fix/booking-overlap`, `docs/uml`.
- Open a pull request into `main`. At least **one teammate reviews and approves** before merging. Use "Squash and merge".

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(bookings): reject bookings longer than 4 hours
fix(rooms): hide disabled rooms from search
docs: add API table to README
test(bookings): cover overlap edge cases
```

Small commits, one idea each. Reference the issue: `feat(admin): approve hall bookings (#12)`.

## Issues and the project board

Every task is a GitHub Issue with a label (`feature`, `bug`, `docs`, `test`, `devops`) and an assignee. The GitHub Project board has columns **Backlog → In progress → In review → Done**. Move your card when its state changes; a merged PR that says `Closes #12` moves it to Done automatically.

## Ownership

| Member | Area | Example issues |
|---|---|---|
| Youssef Bardissy (lead) | Architecture, booking rules, reviews, releases | conflict detection, approval flow, merge PRs |
| Ahmed Tamer | Backend API | auth routes, room CRUD, validation |
| Omar Afifi | Frontend | room search page, room timeline, my bookings |
| Youssef Sameh | Admin + QA/DevOps | admin dashboard, tests, GitHub Actions, deployment |

Everyone opens issues, writes code in their area, and reviews at least one PR from someone else each week.

## Before opening a PR

1. `npm run build` passes.
2. `npm test` passes. New server behaviour comes with a test (see [server/test/README.md](server/test/README.md)).
3. You ran the app and clicked through what you changed.
4. The PR description says what changed and how to test it.
