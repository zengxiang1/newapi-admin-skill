# NewAPI Management API Reference

This reference highlights common management areas. The complete generated endpoint registry is `references/management-endpoints.json`; use it with `scripts/newapi-admin-api.js endpoints` and `call`. Prefer official NewAPI documentation for exact version-specific behavior.

## Auth

Official reference: https://docs.newapi.pro/en/docs/api/management/auth

Management APIs require administrator authorization. Use a known admin bearer token when available, or log in with an administrator account and preserve the returned token/cookie according to the deployment behavior.

Common request headers:

- `Authorization: Bearer <token>` when using token authentication.
- `Content-Type: application/json` for JSON request bodies.

Common failures:

- `401 Unauthorized`: missing, expired, malformed, or deployment-specific auth token.
- `403 Forbidden`: authenticated user is not an administrator or lacks permission for the endpoint.
- HTML login response instead of JSON: base URL may point to the UI route, auth is missing, or reverse proxy routing is incorrect.

## User Auth

Use User Auth endpoints only to obtain or validate administrator credentials for management work.

Common endpoint:

- `POST /api/user/login`: log in with username/password. Store returned credentials only in a local, user-managed config file.

Do not place real login credentials in this skill.

## Channel Management

Use Channel endpoints to inspect provider routing, API keys, priorities, weights, model mapping, status, and error behavior.

Typical endpoint patterns:

- `GET /api/channel/`: list channels.
- `GET /api/channel/{id}`: inspect one channel.
- `POST /api/channel/`: create channel.
- `PUT /api/channel/`: update channel.
- `DELETE /api/channel/{id}`: delete channel.

Read response fields commonly include channel id, name, type, status, model list or mapping, priority, weight, group restrictions, and timestamps. Treat key-like fields as sensitive.

## Model Management

Use Model endpoints to inspect and maintain available models, aliases, ratios, completion ratios, and model-level pricing.

Typical endpoint patterns:

- `GET /api/models/`: list models.
- `GET /api/models/{id}`: inspect one model when supported by the deployment.
- `POST /api/models/`: create model metadata.
- `PUT /api/models/`: update model metadata.
- `DELETE /api/models/{id}`: delete model metadata.

Use `scripts/newapi-admin-api.js list-models` for model-management inventory. Do not assume `GET /api/models` and `GET /api/models/` are equivalent: some NewAPI deployments route the no-trailing-slash path to the system model-name map, while the trailing-slash path returns management records such as `items`, `total`, `status`, `vendor_id`, `bound_channels`, and `enable_groups`.

Pricing or ratio changes require an explicit dry-run preview and user confirmation before apply.

## Token Management

Use Token endpoints to inspect user API tokens, quotas, expiration, status, and token-level controls.

Typical endpoint patterns:

- `GET /api/token/`: list tokens.
- `GET /api/token/{id}`: inspect one token.
- `POST /api/token/`: create token.
- `PUT /api/token/`: update token.
- `DELETE /api/token/{id}`: delete token.

Token values, keys, and secrets must be redacted in outputs and backups unless the user explicitly asks for a secure local export.

## User Management

Use User endpoints to inspect accounts, quotas, groups, status, permissions, invitation relationships, and administrator flags.

Typical endpoint patterns:

- `GET /api/user/`: list users.
- `GET /api/user/{id}`: inspect one user.
- `POST /api/user/`: create user.
- `PUT /api/user/`: update user.
- `DELETE /api/user/{id}`: delete user.

Quota and permission changes should be scoped to one user first, then broadened only after validation.

## Logs

Use Logs endpoints for request, error, billing, and audit diagnosis.

Typical endpoint patterns:

- `GET /api/log/`: list logs.
- `GET /api/log/self`: inspect current user's logs where supported.

Useful filters are deployment-specific but usually include user, token, model, channel, request status, time range, and keyword-like search.

## Groups

Use Group endpoints to inspect and manage request authorization, group pricing, model availability, channel authorization, and user group assignment.

Typical endpoint patterns:

- `GET /api/group/`: list groups.
- `GET /api/group/{id}`: inspect one group when supported.
- `POST /api/group/`: create group.
- `PUT /api/group/`: update group.
- `DELETE /api/group/{id}`: delete group.

Group changes can affect many users and channels. Always dry-run and summarize the affected group, models, channels, and pricing fields before applying.

## Pagination and Response Shape

NewAPI deployments may vary by version. When listing resources, first try explicit pagination query fields such as `p`, `page`, `page_size`, or `size` only if the endpoint documents or accepts them. If an endpoint returns a wrapper such as `data`, `items`, `rows`, or `total`, preserve the wrapper in raw output and summarize counts separately.

## Permission Notes

Most management endpoints require administrator access. Root-only or deployment-owner settings are outside this first skill version unless the user explicitly extends scope.
