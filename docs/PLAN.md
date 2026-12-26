# Implementation plan

The directory was empty at the start: greenfield.

## Phase 1 (this repository)
1. Docs: architecture, data model, API contracts, adapter interface.
2. Backend foundation: config, Mongo, indexes/validators, errors, logging, health.
3. Auth and multi-tenancy: Auth.js + FastAPI sessions, signed API tokens, RBAC, tenant repository.
4. Properties, images, categories, Excel import/export.
5. Adapter registry, demo adapter, encrypted website accounts.
6. Campaigns, job queue, engine, scheduler, real-time events.
7. Web app: layout, i18n, dashboard, properties, wizard, monitor, management pages.
8. Tests, Docker Compose, Nginx, seed data, README.

## Phase 2 (not started)
First authorized real website adapter. Needs: a destination site whose terms permit
automation (or an official API), an account you own, and written confirmation of what
is allowed. No real website is supported until its adapter is implemented and tested.

## Phase 3 (not started)
More verified integrations, automatic renewal rules, billing provider, production
monitoring. (Basic scheduling, analytics and plan limits already exist in Phase 1.)
