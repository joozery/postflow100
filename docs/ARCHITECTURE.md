# Architecture

```
Browser ──► Nginx ──┬─► web (Next.js, Auth.js)
                    └─► api (FastAPI)  /api/v1, /ws
                          │      ▲ pub/sub events
              MongoDB ◄───┤      │
                          ▼      │
                        Redis ◄─► worker (Celery)  ◄── beat (scheduler)
                                   └─ adapters ─► destination websites
              R2 / S3 / local disk ◄── images
```

## Authentication
1. Auth.js (Credentials provider) calls `POST /api/v1/auth/login` server-to-server with
   `X-Internal-Secret`. FastAPI checks the password and creates an `auth_sessions` row.
2. Auth.js keeps an HTTP-only encrypted session cookie holding the user id and session id.
3. The browser asks `GET /api/token` (web) for a 5-minute HS256 token, then calls FastAPI.
4. FastAPI verifies the signature, then reloads session, user and membership from MongoDB.
   Roles are never trusted from the token, so revocation and role changes apply at once.

## Tenancy
Every tenant document carries `organizationId`. Request code reaches tenant data only
through `TenantRepository`, which injects `organizationId` (and hides soft-deleted
documents) on every find, update and aggregation. Workers build the same repository from
the job's own `organizationId` and re-check that property and account belong to it.

## Roles
| | super_admin | owner | agent | viewer |
|-|-|-|-|-|
| Platform admin | yes | | | |
| Team, settings, accounts | | yes | read accounts | read |
| Properties | | all | assigned | read |
| Campaigns and jobs | | all | own | read |

## Job lifecycle
`draft? → scheduled → queued → processing → authenticating → uploading_images →
publishing → success`, or `verification_required`, `failed`, `cancelled`.

* A worker claims a job with an atomic `queued → processing` update, so duplicate
  queue messages are harmless.
* One Redis lock per website account; per-website rate limit.
* `submissionAttempted` is stored **before** the submit call. Any later run must ask the
  adapter to look the listing up first and never resubmits blindly. If the adapter cannot
  verify, the job fails with `SUBMISSION_UNCERTAIN` for a human to check.
* Transient errors retry with exponential backoff up to `JOB_MAX_ATTEMPTS`.
* Beat promotes due scheduled jobs, re-sends stuck queued jobs and recovers jobs whose
  worker stopped sending heartbeats.
* CAPTCHA / OTP / MFA are never bypassed: the job pauses in `verification_required`.

## Real time
Workers publish to Redis channel `events:{organizationId}`. `/ws` authenticates with the
first message (tokens stay out of URLs and access logs), subscribes to the caller's own
organization channel and filters agent events to their own jobs. The UI also polls.

## Secrets
Website credentials and browser session data are AES-256-GCM encrypted with a key from
the environment; organization and account ids are bound as associated data. The API never
returns them, and log metadata is redacted.

## Storage
`STORAGE_DRIVER=s3` returns presigned PUT URLs (Cloudflare R2 or any S3 API).
`STORAGE_DRIVER=local` imitates this with HMAC-signed API URLs for development. Every
upload is then verified by content (type, size, dimensions) before it becomes an image.
