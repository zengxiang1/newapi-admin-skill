# NewAPI Admin Skill

[English README](README.md)

NewAPI Admin Skill 是一个用于操作 NewAPI 管理端 API 的 Codex 技能。它包含管理端操作说明、接口参考、端点注册表，以及一个本地 Node.js CLI，用于认证后的只读查询、写操作 dry-run、备份和接口发现。

## 功能

- 支持管理员 Bearer Token 或本地登录会话认证。
- 支持只读查看渠道、模型、令牌、用户、日志、分组、供应商、系统选项、兑换码等资源。
- 写操作默认 dry-run，必须显式传入 `--apply --confirm-reviewed` 才会真正执行。
- 自动脱敏密码、token、key、cookie、secret 等敏感字段。
- 内置从 NewAPI 管理端文档生成的端点注册表。
- 提供更稳妥的 `list-models` 命令，规避部分部署里 `/api/models` 和 `/api/models/` 路由结果不同的问题。

## 仓库结构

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

## 环境要求

- Node.js 18 或更高版本。
- NewAPI 实例地址。
- 通过本地私有配置文件或环境变量提供管理员认证信息。

不要提交真实密码、token、cookie、API key 或未脱敏备份。

## 初始化配置

创建本地私有配置：

```bash
node scripts/newapi-admin-api.js init-config
```

默认配置文件位置：

```text
%USERPROFILE%\.newapi-admin\config.local.json
```

如果使用账号密码登录认证，继续运行：

```bash
node scripts/newapi-admin-api.js login
```

登录会话会缓存在：

```text
%USERPROFILE%\.newapi-admin\session.local.json
```

也可以指定自定义配置：

```bash
node scripts/newapi-admin-api.js --config config.local.json list channels
```

或使用 `NEWAPI_BASE_URL`、`NEWAPI_ADMIN_TOKEN`、`NEWAPI_ADMIN_CONFIG` 等环境变量。

## 常用命令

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

## 安全机制

只读操作会在目标实例和认证信息明确时直接执行。写操作默认只输出 dry-run 请求摘要：

```bash
node scripts/newapi-admin-api.js update channels 1 --body '{"status":2}'
```

确认 dry-run 内容无误后，才使用下面的命令真正执行：

```bash
node scripts/newapi-admin-api.js update channels 1 --body '{"status":2}' --apply --confirm-reviewed
```

生产环境、渠道路由、价格倍率、模型同步、分组权限、令牌和用户变更都应额外谨慎。

## 模型列表注意事项

优先使用：

```bash
node scripts/newapi-admin-api.js list-models
```

部分 NewAPI 部署中，不带尾斜杠的 `GET /api/models` 会返回系统模型名称映射，而带尾斜杠的 `GET /api/models/` 才返回模型管理表。`list-models` 会使用管理路径，并默认携带分页参数 `p=1&page_size=100`。

## 上传 GitHub 前的换行处理

本仓库包含 `.gitattributes`，用于在 Windows、macOS、Linux 间统一文本文件为 LF。修改规则后如果 Git 提示换行警告，运行：

```bash
git add --renormalize .
git status
```

