# NewAPI Admin Operations

Use these recipes with `scripts/newapi-admin-api.js` and `references/management-api.md`.

## Inspect Channels

Goal: confirm provider routing, status, priority, weights, group authorization, and model mapping.

Recommended flow:

1. Run `list channels`.
2. Inspect suspicious channels with `get channels <id>`.
3. Check recent logs filtered by channel when supported by the deployment.
4. For changes, dry-run the update and summarize affected models, groups, priority, weight, and key fields.

## Triage Error Logs

Goal: find failing requests and isolate whether the issue is user, token, model, channel, provider, or quota related.

Recommended flow:

1. Run `list logs --query status=error` or an equivalent deployment-supported filter.
2. Group failures by model, channel, user, and token.
3. Inspect the related channel and user.
4. Recommend the narrowest validation request before any config change.

## Sync or Review Models

Goal: compare model metadata, aliases, ratios, completion ratios, and availability.

Recommended flow:

1. Back up models and channels.
2. Run `list-models` and `list channels`.
3. Compare expected model names with channel mappings.
4. Treat pricing or ratio updates as risky: dry-run first, show old and new values, then wait for explicit confirmation.

For "list all models" requests, use:

```bash
node scripts/newapi-admin-api.js list-models
```

`list-models` calls the model-management path `/api/models/` with default pagination (`p=1&page_size=100`). Avoid raw `request GET /api/models` for model inventory unless you intentionally want the system model-name map; on some deployments the no-trailing-slash route returns channel-type groups instead of model-management records.

## Check User Quota and Access

Goal: explain why a user cannot call a model or why quota is not behaving as expected.

Recommended flow:

1. Inspect the user by id or search query.
2. Inspect the user's group.
3. Inspect token status and quota.
4. Inspect logs for the user's recent failures.
5. Summarize quota, group, token, model, and channel blockers separately.

## Manage Tokens

Goal: inspect or modify API tokens safely.

Recommended flow:

1. List tokens for the user or token id.
2. Redact token strings in all output.
3. For updates, dry-run the payload and summarize quota, expiration, status, and permission changes.
4. For deletion, confirm token id, owner, and last-use evidence before apply.

## Review Group Authorization

Goal: verify which users, channels, and models a group can access.

Recommended flow:

1. List groups and inspect the target group.
2. List channels with group restrictions.
3. List affected users or sample one user in the group.
4. For changes, dry-run and summarize affected users, channels, models, limits, and pricing fields.

## Backup Before Risky Changes

Run a backup before bulk edits or pricing/ratio/group/channel changes:

```bash
node scripts/newapi-admin-api.js backup --out newapi-admin-backup.json
```

The backup output is redacted by default. Store unredacted exports only in a secure local location when the user explicitly requests it.

## Provide Credentials Privately

Do not paste credentials into chat. From a local terminal in the skill folder, run:

```bash
node scripts/newapi-admin-api.js init-config
```

The command writes `%USERPROFILE%\.newapi-admin\config.local.json` by default. Secret fields are typed locally and are not printed. The CLI automatically uses this file when `--config` is omitted.

After `auth.type` is set to `login`, run:

```bash
node scripts/newapi-admin-api.js login
```

If NewAPI returns a cookie or token, the CLI stores it in `%USERPROFILE%\.newapi-admin\session.local.json` and reuses it for later commands. Clear it with:

```bash
node scripts/newapi-admin-api.js logout
```

## Discover Any Management Endpoint

The script bundles a generated registry of official management API pages:

```bash
node scripts/newapi-admin-api.js endpoints
node scripts/newapi-admin-api.js endpoints channel
node scripts/newapi-admin-api.js call channel-test-id --param id=1
node scripts/newapi-admin-api.js call models-id GET --param id=1
```

When a key has multiple methods, pass the method after the key. Write methods are still dry-run unless `--apply --confirm-reviewed` is provided.

If a local search tool such as `rg` fails because of platform permissions, fall back to PowerShell's `Select-String` or `Get-ChildItem` instead of blocking the operation. Example:

```powershell
Select-String -Path scripts\newapi-admin-api.js -Pattern 'models|page_size|query' -Context 3,6
```
