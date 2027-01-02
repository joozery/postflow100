# API contracts

Base `/api/v1`. Interactive OpenAPI: `http://localhost:8100/docs`.
Auth: `Authorization: Bearer <token>`. JSON is camelCase.

Errors: `{"error": {"code": "PLAN_LIMIT", "message": "...", "details": {}}}`
Lists: `{"items": [], "total": 0, "page": 1, "pageSize": 20}`

| Method and path | Role |
|-|-|
| POST `/auth/register`, `/auth/login`, `/auth/logout` | internal secret |
| GET `/auth/me`, POST `/auth/password` | any |
| GET/POST `/properties`, GET/PATCH/DELETE `/properties/{id}` | read any / write owner, agent |
| POST `/properties/{id}/duplicate`, `/properties/bulk` | owner, agent |
| GET `/properties/export`, `/properties/import-template`, POST `/properties/import` | owner, agent |
| POST `/properties/{id}/images/presign`, `/complete`; PUT `/images/order`; DELETE `/images/{imageId}` | owner, agent |
| GET/POST `/shortlists`, GET/PUT/DELETE `/shortlists/{id}` (properties picked for a customer) | read any / write owner, agent |
| GET `/public/shortlists/{token}`, `/public/shortlists/{token}/properties/{id}`; POST `/public/shortlists/{token}/views` | public, by link |
| GET/POST/DELETE `/categories` | read any / write owner |
| GET `/websites` | any |
| GET/POST `/accounts`, POST `/accounts/{id}/check`, DELETE `/accounts/{id}` | read any / write owner |
| POST `/campaigns/preview`, POST `/campaigns`, GET `/campaigns`, `/campaigns/{id}` | owner, agent |
| GET `/jobs`, `/jobs/{id}`, `/jobs/{id}/logs` | any |
| POST `/jobs/{id}/retry`, `/cancel`, `/verify-complete` | owner, agent |
| GET `/listings`, POST `/listings/{id}/actions` `{action: update|renew|delete}` | read any / write owner, agent |
| GET `/dashboard`, `/analytics` | any |
| GET `/notifications`, POST `/notifications/read` | any |
| GET/POST `/team`, PATCH/DELETE `/team/{id}` | owner |
| GET `/subscription`, `/activity`; GET/PATCH `/organization` | owner (subscription: any) |
| GET `/admin/overview`, `/admin/health`, `/admin/websites`, `/admin/activity` | super_admin |
| GET `/admin/customers`, GET/PATCH `/admin/customers/{id}` (end date, plan, suspended) | super_admin |
| GET `/admin/customers/{id}/usage?date=YYYY-MM-DD` (posts of one day in Thailand, today by default) | super_admin |
| GET `/admin/payments`, POST `/admin/payments/{id}/approve` or `/reject`, PUT `/admin/payment-info` | super_admin |
| GET `/admin/pricing`, PUT `/admin/pricing/options`, POST/PATCH `/admin/pricing/coupons` | super_admin |
| GET `/admin/jobs`, `/admin/jobs/{id}/logs` | super_admin |
| GET `/health/live`, `/health/ready` | public |

WebSocket `/ws`: send `{"type":"auth","token":"..."}` first; the server answers
`{"type":"ready"}` and then `{"type":"job", "job": {...}}` events.

Full schema: [openapi.json](openapi.json).
