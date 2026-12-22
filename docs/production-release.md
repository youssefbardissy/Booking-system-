# Nile Rooms production release checklist

Target service: NileRoomsBooking. Requested URL: https://nileroomsbooking.up.railway.app (availability unconfirmed). Existing production: https://booking-system-production-b84cb7f9.up.railway.app. Preserve the existing project, volume and booking history. Do not create a replacement database or claim the new URL until Railway confirms it.

## Before release

- [ ] The Railway project owner grants the authorized team access to the existing service. Verify the GitHub source branch, current deployment commit, mounted volume and DB_PATH. Back up the persistent volume through the service's Backups tab and record the backup timestamp and deployment SHA privately. See https://docs.railway.com/volumes/backups.
- [ ] Verify Resend sending domain ownership with the authorized DNS manager. Use a sender address under that verified domain. Resend test-only senders cannot send to arbitrary recipients; see https://resend.com/docs/api-reference/errors.
- [ ] Configure the existing service's secrets in Railway: ADMIN_EMAIL=admin1@nu.edu.eg, ADMIN_PASSWORD (fresh unique secret, at least 12 characters), JWT_SECRET (random secret at least 32 characters), RESEND_API_KEY and EMAIL_FROM. Never write secret values to the repository or print them in logs. Preserve DB_PATH and the existing volume. Use one app replica while verification codes are in memory.
- [ ] Use isolated staging storage and a private test inbox belonging to an authorized NU user. Confirm registration requires a code delivered to that inbox, rejects external domains and expired/reused codes, and grants only ordinary booking access. Verify staff can register using their own NU inbox. Confirm old demo and other administrator accounts cannot authenticate while their historical bookings remain intact. Confirm admin password rotation invalidates old sessions. For existing legitimate accounts, verify with their original password and inbox.
- [ ] Run npm test, npm --prefix client test, and npm run build. Review the combined changes from campus-access PR #49 and the frontend work. Confirm no conflicts and required CI/approval. Retain individual commit history with regular merge commits.

## Release and verification

1. Confirm the backup exists and the correct persistent volume is attached. Do not delete or replace the volume.
2. After approval, deploy the reviewed combined commit to the existing service. Check /api/health and deployment logs without exposing secrets. Confirm the previous bookings are still present. Validate real email delivery and login in staging first; use only authorized accounts and avoid modifying live reservations for QA.
3. In the existing service's Settings > Networking > Public Networking, request the NileRoomsBooking subdomain if available. Preserve the existing public URL where supported until the new URL is verified. Rename the existing service only after confirming dependencies and data paths. See https://docs.railway.com/networking/domains/working-with-domains.
4. Check HTTPS, landing, login, registration, discovery, calendar, booking history, admin management and mobile layouts. Capture before/after screenshots without private data. Update documentation and project status with actual URL, deployment SHA and checks. The requested URL is not live until observed.

## Rollback

If health, login, email delivery or persistence fails, stop the rollout. Coordinate with the owner to roll back to the last healthy deployment using Railway deployment history. Preserve the volume and verify compatibility with the new campus_access table. A rollback to the old authentication version may re-enable old demo access; restrict access before exposing it and prioritize a secure fix. Restore the database backup only with the owner's explicit approval and after assessing any bookings created since that backup. Never overwrite newer booking data casually.
