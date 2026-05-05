---
name: newapi-admin
description: Operate NewAPI management APIs for administrator authentication, channel, model, token, user, log, and group workflows. Use when Codex needs to call or reason about NewAPI admin API endpoints, prepare API requests, inspect admin resources, run backups, perform batch queries, or plan dry-run write operations safely.
---

# NewAPI Admin API

## Workflow

1. Identify the management area: Auth, Channel, Model, Token, User, Logs, or Groups.
2. Read `references/management-api.md` for endpoint paths, request shape, permissions, and common 401/403 handling.
3. For operational recipes such as channel inspection, error-log triage, model sync, quota checks, token management, or group authorization, read `references/operations.md`.
4. Use `scripts/newapi-admin-api.js` for repeatable API work. Prefer `list`, `get`, `request`, and `backup` for read-only tasks.
5. Treat every create, update, delete, or batch mutation as risky. Run the script in dry-run mode first, show the request summary, and apply only after the user explicitly confirms.
6. Never ask the user to paste administrator passwords, API keys, tokens, or production secrets into chat. Tell them to run `init-config` locally, or to use environment variables.
7. Never store real secrets in skill files. Redact sensitive fields in output.

## Script Usage

Use the bundled CLI from the skill folder:

```bash
node scripts/newapi-admin-api.js --help
node scripts/newapi-admin-api.js init-config
node scripts/newapi-admin-api.js login
node scripts/newapi-admin-api.js endpoints models
node scripts/newapi-admin-api.js call models-id GET --param id=1
node scripts/newapi-admin-api.js list channels
node scripts/newapi-admin-api.js list-models
node scripts/newapi-admin-api.js request GET /api/channel/
node scripts/newapi-admin-api.js backup --out backup.json
node scripts/newapi-admin-api.js logout
```

Configuration should include a NewAPI base URL and either an admin bearer token or login credentials. Prefer the default private config at `%USERPROFILE%\.newapi-admin\config.local.json`, created by `init-config`. Login sessions are cached locally at `%USERPROFILE%\.newapi-admin\session.local.json` when the server returns a cookie, token, or user id. For a custom config path, use `--config` or `NEWAPI_ADMIN_CONFIG`. See `references/config.example.json` for the shape only.

The script includes `references/management-endpoints.json`, a generated registry of all official management API pages found in the NewAPI docs. Use `endpoints [filter]` to discover keys and `call ENDPOINT_KEY [METHOD]` for endpoints that are not covered by `list/get/create/update/delete` resource aliases.

For model inventory, prefer `list-models` over raw `request GET /api/models`. Some deployments route `/api/models` without a trailing slash to a system model-name map, while `/api/models/` returns the model-management table. `list-models` uses the management path and default pagination (`p=1&page_size=100`) so a typical full model table is returned in one read-only call. Add `--query p=2` or another supported pagination field only when the returned `total` exceeds the page size.

## Safety Rules

- Read operations may be executed when credentials and target instance are clear.
- Credentials must be supplied through the local private config file or environment variables, not through chat messages.
- Cached login sessions must remain in the user's local profile and can be cleared with `logout`.
- Write operations are dry-run by default and require `--apply --confirm-reviewed`.
- Before applying a write, summarize method, URL path, query, redacted body, and expected blast radius.
- For production instances, validate with one narrow resource before batch operations.
- If official documentation and a running deployment disagree, trust the running deployment for behavior and note the version mismatch.

## Response Style

- Give concise operator steps first, then mention key risks or assumptions.
- Include exact endpoint paths and field names when referencing API behavior.
- Summarize API responses instead of dumping large JSON unless the user asks for raw output.
- State clearly when no live request was made because the command was a dry run.
