# MongoDB collections and indexes

Source of truth: `services/api/app/database/indexes.py` (applied by
`scripts/init_db.py` and at API start). All ids are `ObjectId`. Tenant documents carry
`organizationId`, `createdAt`, `updatedAt`; soft-deleted ones carry `deletedAt`.

| Collection | Purpose | Key indexes (u = unique) |
|-|-|-|
| users | logins | email (u) |
| organizations | tenants | name |
| memberships | user ↔ organization, role | organizationId+userId (u), userId |
| auth_accounts | login provider per user | provider+providerAccountId (u) |
| auth_sessions | revocable sessions | userId, expiresAt (TTL) |
| properties | listings | organizationId+code (u, not deleted), org+status, org+createdAt |
| property_categories | custom categories | organizationId+name (u) |
| property_images | uploads, order, cover | organizationId+propertyId+order |
| shortlists | properties picked for a customer, public by `token` | token (u), org+createdAt |
| shortlist_views | one row per visitor of a link: opens and properties seen | shortlistId+visitorId (u), org+shortlistId |
| websites | adapter catalogue (global) | key (u) |
| website_capabilities | per-adapter capability rows | websiteKey+capability (u) |
| website_accounts | encrypted credentials | org+websiteKey+label (u, not deleted) |
| publishing_campaigns | a wizard run | org+createdAt, org+status |
| publishing_jobs | one property → one account | idempotencyKey (u), campaignId+status, scheduledAt+status, org+status, org+createdAt, propertyId+websiteKey, activeKey (u, sparse) |
| published_listings | external id and URL | org+propertyId+websiteAccountId (u while active), propertyId+websiteKey |
| schedules | campaign timing | scheduledAt+status |
| automation_logs | per-job step log | jobId+createdAt |
| notifications | in-app | org+userId+createdAt |
| subscriptions | plan per organization; `suspendedAt` set = switched off by the platform admin | organizationId (u) |
| subscription_plans | limits (global) | code (u) |
| audit_logs | who did what | org+createdAt |
| system_settings | platform settings | key (u) |
| demo_remote_listings | the demo "website"'s own storage | idempotencyKey (u) |

`activeKey` exists only while a job is in flight and is what prevents two concurrent
publications of one property to one account.
