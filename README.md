# NewAPI Admin Skill

[中文文档](README.zh-CN.md)

NewAPI Admin Skill is a Codex skill for operating NewAPI administrator APIs safely. It includes concise operating instructions, endpoint references, and a local Node.js CLI for authenticated read-only inspection, dry-run writes, backups, and endpoint discovery.

## Features

- Administrator authentication with bearer tokens or local login sessions.
- Read-only inspection for channels, models, tokens, users, logs, groups, vendors, options, redemptions, and related resources.
- Dry-run protection for write operations; writes require `--apply --confirm-reviewed`.
- Automatic redaction for sensitive fields such as passwords, tokens, keys, cookies, and secrets.
- Generated endpoint registry from NewAPI management API docs.
- Safer model inventory through `list-models`, which avoids the `/api/models` vs `/api/models/` routing ambiguity found in some deployments.

## Repository Layout

```text
.
├── SKILL.md
├── agents/
│   └── openai.yaml
├── references/
│   ├── config.example.json
│   ├── management-api.md
│   ├── management-endpoints.json
│   └── operations.md
└── scripts/
    └── newapi-admin-api.js
```

## Requirements

- Node.js 18 or newer.
- A NewAPI instance URL.
- Administrator credentials supplied locally through a private config file or environment variables.

Never commit real credentials, tokens, cookies, API keys, or unredacted backups.

## Setup

Create a private local configuration:

```bash
node scripts/newapi-admin-api.js init-config
```

By default, the CLI writes:

```text
%USERPROFILE%\.newapi-admin\config.local.json
```

For login-based authentication, run:

```bash
node scripts/newapi-admin-api.js login
```

Login sessions are cached locally at:

```text
%USERPROFILE%\.newapi-admin\session.local.json
```

You can also use a custom config path:

```bash
node scripts/newapi-admin-api.js --config config.local.json list channels
```

or environment variables such as `NEWAPI_BASE_URL`, `NEWAPI_ADMIN_TOKEN`, and `NEWAPI_ADMIN_CONFIG`.

## Common Commands

```bash
node scripts/newapi-admin-api.js --help
node scripts/newapi-admin-api.js endpoints models
node scripts/newapi-admin-api.js list channels
node scripts/newapi-admin-api.js list-models
node scripts/newapi-admin-api.js list users
node scripts/newapi-admin-api.js get channels 1
node scripts/newapi-admin-api.js call models-id GET --param id=1
node scripts/newapi-admin-api.js request GET /api/channel/
node scripts/newapi-admin-api.js backup --out newapi-admin-backup.json
```

## Safety Model

Read operations are executed directly when credentials and target instance are configured. Write operations are dry-run by default:

```bash
node scripts/newapi-admin-api.js update channels 1 --body '{"status":2}'
```

To actually apply a write, review the dry-run summary first, then run:

```bash
node scripts/newapi-admin-api.js update channels 1 --body '{"status":2}' --apply --confirm-reviewed
```

Use extra care for production instances, channel routing changes, pricing or ratio updates, model sync, group authorization, and token or user changes.

## Model Inventory Note

Prefer:

```bash
node scripts/newapi-admin-api.js list-models
```

Some NewAPI deployments route `GET /api/models` without a trailing slash to a system model-name map, while `GET /api/models/` returns model-management records. `list-models` uses the management path and default pagination (`p=1&page_size=100`).

## Publishing

This repository includes `.gitattributes` to keep text files normalized as LF across Windows, macOS, and Linux. If Git warns about line endings after changing attributes, run:

```bash
git add --renormalize .
git status
```

