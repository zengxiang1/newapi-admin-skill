#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const VERSION = "1.0.0";
const os = require("os");
const readline = require("readline");
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const RESOURCE_PATHS = {
  channels: "/api/channel/",
  channel: "/api/channel/",
  channelModels: "/api/channel/models",
  channelModelsEnabled: "/api/channel/models_enabled",
  models: "/api/models/",
  model: "/api/models/",
  missingModels: "/api/models/missing",
  tokens: "/api/token/",
  token: "/api/token/",
  tokenUsage: "/api/usage/token",
  users: "/api/user/",
  user: "/api/user/",
  self: "/api/user/self",
  userModels: "/api/user/models",
  userGroups: "/api/user/groups",
  userTokens: "/api/user/token",
  affiliates: "/api/user/aff",
  logs: "/api/log/",
  log: "/api/log/",
  selfLogs: "/api/log/self",
  tokenLogs: "/api/log/token",
  groups: "/api/group/",
  group: "/api/group/",
  prefillGroups: "/api/prefill_group/",
  prefillGroup: "/api/prefill_group/",
  redemptions: "/api/redemption/",
  redemption: "/api/redemption/",
  vendors: "/api/vendors/",
  vendor: "/api/vendors/",
  tasks: "/api/task/",
  task: "/api/task/",
  mjTasks: "/api/mj/",
  statistics: "/api/data/",
  selfStatistics: "/api/data/self",
  options: "/api/option/",
  systemStatus: "/api/status",
  systemAbout: "/api/about",
  systemPricing: "/api/pricing",
  systemModels: "/api/models",
  setup: "/api/setup",
  verifyStatus: "/api/verify/status",
  twoFactorStatus: "/api/user/2fa/status"
};
const BACKUP_RESOURCES = ["channels", "models", "tokens", "users", "logs", "groups", "redemptions", "vendors", "options"];
const ENDPOINTS = loadEndpointRegistry();
const SENSITIVE_RE = /(password|passwd|pwd|token|secret|key|access[_-]?token|refresh[_-]?token|authorization|cookie)/i;

function main() {
  run(process.argv.slice(2)).catch((error) => {
    const status = error.status ? `HTTP ${error.status}` : "ERROR";
    console.error(`${status}: ${error.message}`);
    if (error.details) {
      console.error(JSON.stringify(redact(error.details), null, 2));
    }
    process.exit(error.exitCode || 1);
  });
}

async function run(argv) {
  const parsed = parseArgs(argv);
  if (parsed.help || !parsed.command) {
    printHelp();
    return;
  }
  if (parsed.version) {
    console.log(VERSION);
    return;
  }

  const command = parsed.command;
  if (command === "redact-test") {
    const input = parsed.body ? JSON.parse(parsed.body) : {};
    printJson(redact(input));
    return;
  }
  if (command === "init-config") {
    await initConfig(parsed);
    return;
  }
  if (command === "logout") {
    logout();
    return;
  }

  const config = loadConfig(parsed);

  if (command === "login") {
    await login(config, parsed);
    return;
  }
  if (command === "request") {
    await requestCommand(config, parsed);
    return;
  }
  if (command === "endpoints") {
    endpointsCommand(parsed);
    return;
  }
  if (command === "call") {
    await callCommand(config, parsed);
    return;
  }
  if (command === "list") {
    await listCommand(config, parsed);
    return;
  }
  if (command === "list-models") {
    await listModelsCommand(config, parsed);
    return;
  }
  if (command === "get") {
    await getCommand(config, parsed);
    return;
  }
  if (command === "create" || command === "update" || command === "delete") {
    await mutateCommand(config, parsed);
    return;
  }
  if (command === "backup") {
    await backupCommand(config, parsed);
    return;
  }

  throw userError(`Unknown command: ${command}`);
}

function parseArgs(argv) {
  const out = {
    query: [],
    params: {},
    headers: {},
    apply: false,
    confirmReviewed: false,
    json: true
  };
  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") out.help = true;
    else if (arg === "--version") out.version = true;
    else if (arg === "--config" || arg === "-c") out.config = requireValue(argv, ++i, arg);
    else if (arg === "--out") out.out = requireValue(argv, ++i, arg);
    else if (arg === "--base-url") out.baseUrl = requireValue(argv, ++i, arg);
    else if (arg === "--token") out.token = requireValue(argv, ++i, arg);
    else if (arg === "--timeout") out.timeoutMs = Number(requireValue(argv, ++i, arg));
    else if (arg === "--body") out.body = requireValue(argv, ++i, arg);
    else if (arg === "--body-file") out.bodyFile = requireValue(argv, ++i, arg);
    else if (arg === "--query" || arg === "-q") out.query.push(requireValue(argv, ++i, arg));
    else if (arg === "--param" || arg === "-p") {
      const value = requireValue(argv, ++i, arg);
      const index = value.indexOf("=");
      if (index === -1) throw userError("--param must look like name=value");
      out.params[value.slice(0, index)] = value.slice(index + 1);
    }
    else if (arg === "--header" || arg === "-H") {
      const [name, ...rest] = requireValue(argv, ++i, arg).split(":");
      if (!name || rest.length === 0) throw userError("--header must look like 'Name: value'");
      out.headers[name.trim()] = rest.join(":").trim();
    } else if (arg === "--auth-type") out.authType = requireValue(argv, ++i, arg);
    else if (arg === "--apply") out.apply = true;
    else if (arg === "--confirm-reviewed") out.confirmReviewed = true;
    else if (arg === "--raw") out.raw = true;
    else if (arg.startsWith("--")) throw userError(`Unknown option: ${arg}`);
    else positional.push(arg);
  }

  out.command = positional[0];
  out.args = positional.slice(1);
  return out;
}

function requireValue(argv, index, flag) {
  if (index >= argv.length || argv[index].startsWith("--")) {
    throw userError(`${flag} requires a value`);
  }
  return argv[index];
}

function printHelp() {
  console.log(`NewAPI Admin API CLI ${VERSION}

Usage:
  node scripts/newapi-admin-api.js --config config.local.json <command> [args] [options]

Commands:
  login                         POST /api/user/login using config auth credentials
  init-config                   Prompt locally for credentials and save private config
  logout                        Remove cached local login session
  request METHOD PATH           Call an arbitrary management API path
  endpoints [filter]            List registered management API endpoint keys
  call ENDPOINT_KEY [METHOD]     Call a registered endpoint; METHOD disambiguates duplicate keys
  list RESOURCE                 List a registered resource alias
  list-models                    List model-management records via /api/models/
  get RESOURCE ID               Get one resource by id
  create RESOURCE --body JSON    Dry-run or create a resource
  update RESOURCE ID --body JSON Dry-run or update a resource
  delete RESOURCE ID             Dry-run or delete a resource
  backup --out FILE             Export core resources with sensitive fields redacted
  redact-test --body JSON        Local-only redaction check

Options:
  -c, --config FILE              JSON config with baseUrl and auth
      --out FILE                 Config path for init-config, or output file for backup
      --auth-type bearer|login   Auth mode for init-config
      --base-url URL             Override config baseUrl
      --token TOKEN              Override config bearer token
      --timeout MS               Override timeout in milliseconds
  -q, --query k=v                Add query parameter, repeatable
  -p, --param name=value         Replace {name} in registered endpoint path, repeatable
  -H, --header "Name: value"     Add request header, repeatable
      --body JSON                JSON request body
      --body-file FILE           JSON request body from file
      --apply                    Execute write request
      --confirm-reviewed         Required with --apply for write request
      --raw                      Print unredacted response for explicit local use

Safety:
  POST, PUT, PATCH, and DELETE are dry-run unless both --apply and --confirm-reviewed are present.
  Credentials should live in ${defaultConfigPath()}, not in chat or skill files.
  Login sessions are cached in ${defaultSessionPath()} when the server returns a cookie or token.
`);
}

function loadConfig(parsed) {
  let config = {};
  const configPath = resolveConfigPath(parsed);
  if (configPath) {
    if (!fs.existsSync(configPath)) throw userError(`Config file not found: ${configPath}`);
    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  }
  const baseUrl = parsed.baseUrl || process.env.NEWAPI_BASE_URL || config.baseUrl;
  const session = loadSession(baseUrl);
  const token = parsed.token || process.env.NEWAPI_ADMIN_TOKEN || get(config, ["auth", "token"]) || (session && session.token);
  const timeoutMs = Number(parsed.timeoutMs || process.env.NEWAPI_TIMEOUT_MS || config.timeoutMs || 30000);
  const auth = config.auth || {};
  if (session && session.cookie && !auth.cookie) auth.cookie = session.cookie;
  if (session && session.userId && !auth.userId) auth.userId = session.userId;

  if (!baseUrl) {
    throw userError(`Missing baseUrl. Run 'init-config', pass --config, or set NEWAPI_BASE_URL. Default private config: ${defaultConfigPath()}`, 2);
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw userError("timeoutMs must be a positive number");
  }

  return { ...config, baseUrl, token, timeoutMs, auth };
}

function resolveConfigPath(parsed) {
  if (parsed.config) return parsed.config;
  if (process.env.NEWAPI_ADMIN_CONFIG) return process.env.NEWAPI_ADMIN_CONFIG;
  const fallback = defaultConfigPath();
  return fs.existsSync(fallback) ? fallback : null;
}

function defaultConfigPath() {
  return path.join(os.homedir(), ".newapi-admin", "config.local.json");
}

function defaultSessionPath() {
  return path.join(os.homedir(), ".newapi-admin", "session.local.json");
}

function loadSession(baseUrl) {
  const sessionPath = defaultSessionPath();
  if (!baseUrl || !fs.existsSync(sessionPath)) return null;
  try {
    const session = JSON.parse(fs.readFileSync(sessionPath, "utf8"));
    if (session.baseUrl !== baseUrl) return null;
    return session;
  } catch {
    return null;
  }
}

function saveSession(config, result, cookie) {
  const token = findToken(result);
  const sessionCookie = cookie || (config.auth && config.auth.cookie);
  const userId = findUserId(result);
  if (!token && !sessionCookie && !userId) return false;
  const sessionPath = defaultSessionPath();
  fs.mkdirSync(path.dirname(sessionPath), { recursive: true });
  fs.writeFileSync(sessionPath, `${JSON.stringify({
    baseUrl: config.baseUrl,
    createdAt: new Date().toISOString(),
    token,
    cookie: sessionCookie,
    userId
  }, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  return true;
}

function logout() {
  const sessionPath = defaultSessionPath();
  if (fs.existsSync(sessionPath)) {
    fs.unlinkSync(sessionPath);
    console.log(`Removed cached session: ${sessionPath}`);
  } else {
    console.log(`No cached session found: ${sessionPath}`);
  }
}

async function initConfig(parsed) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw userError("init-config requires an interactive terminal so secrets are not echoed.");
  }
  const outPath = path.resolve(parsed.out || defaultConfigPath());
  const baseUrl = parsed.baseUrl || await promptVisible("NewAPI base URL: ");
  const authType = (parsed.authType || await promptVisible("Auth type (bearer/login) [bearer]: ") || "bearer").toLowerCase();
  const timeoutInput = parsed.timeoutMs || await promptVisible("Timeout ms [30000]: ");
  const timeoutMs = Number(timeoutInput || 30000);
  if (!baseUrl) throw userError("base URL is required");
  if (!["bearer", "login"].includes(authType)) throw userError("auth type must be bearer or login");
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw userError("timeout must be a positive number");

  const auth = { type: authType };
  if (authType === "bearer") {
    auth.token = await promptHidden("Admin bearer token: ");
  } else {
    auth.username = await promptVisible("Admin username: ");
    auth.password = await promptHidden("Admin password: ");
  }
  if ((authType === "bearer" && !auth.token) || (authType === "login" && (!auth.username || !auth.password))) {
    throw userError("credentials are required");
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify({ baseUrl, timeoutMs, auth }, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  console.log(`Private config written: ${outPath}`);
  console.log("Secrets were not printed. Use --config for a custom path, or omit --config to use this default file.");
}

function promptVisible(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let value = "";
    const wasRaw = stdin.isRaw;
    function cleanup() {
      stdin.off("data", onData);
      if (stdin.setRawMode) stdin.setRawMode(Boolean(wasRaw));
      stdout.write("\n");
    }
    function onData(buffer) {
      const text = buffer.toString("utf8");
      for (const ch of text) {
        const code = ch.charCodeAt(0);
        if (code === 3) {
          cleanup();
          reject(userError("Interrupted"));
          return;
        }
        if (ch === "\r" || ch === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (code === 8 || code === 127) {
          value = value.slice(0, -1);
          continue;
        }
        value += ch;
      }
    }
    stdout.write(question);
    stdin.resume();
    if (stdin.setRawMode) stdin.setRawMode(true);
    stdin.on("data", onData);
  });
}

async function login(config, parsed) {
  const { data: result, cookie } = await performLogin(config);
  const saved = saveSession(config, result, cookie);
  if (saved && !parsed.raw) {
    result.sessionCached = true;
  }
  printJson(parsed.raw ? result : redact(result));
}

async function requestCommand(config, parsed) {
  const [methodArg, apiPath] = parsed.args;
  if (!methodArg || !apiPath) throw userError("request requires METHOD and PATH");
  const method = methodArg.toUpperCase();
  const body = readBody(parsed);
  await maybeDryRunOrSend(config, parsed, method, apiPath, body);
}

function endpointsCommand(parsed) {
  const filter = parsed.args[0] ? parsed.args[0].toLowerCase() : "";
  const rows = ENDPOINTS
    .filter((ep) => !filter || ep.key.includes(filter) || ep.category.includes(filter) || ep.path.includes(filter))
    .map((ep) => ({ key: ep.key, method: ep.method, path: ep.path, category: ep.category }));
  printJson(rows);
}

async function callCommand(config, parsed) {
  const [key, methodArg] = parsed.args;
  if (!key) throw userError("call requires ENDPOINT_KEY. Use 'endpoints' to list keys.");
  const matches = ENDPOINTS.filter((ep) => ep.key === key);
  if (matches.length === 0) {
    const suggestion = closestEndpoint(key);
    const hint = suggestion ? ` Did you mean '${suggestion}'?` : "";
    throw userError(`Unknown endpoint '${key}'.${hint} Use 'endpoints ${key.split("-")[0] || ""}' to search.`);
  }
  let endpoint = matches[0];
  if (matches.length > 1) {
    if (!methodArg) {
      throw userError(`Endpoint '${key}' has multiple methods: ${matches.map((ep) => ep.method).join(", ")}. Use 'call ${key} METHOD'.`);
    }
    endpoint = matches.find((ep) => ep.method === methodArg.toUpperCase());
    if (!endpoint) throw userError(`Endpoint '${key}' does not support method ${methodArg.toUpperCase()}.`);
  }
  const apiPath = fillPathParams(endpoint.path, parsed.params);
  await maybeDryRunOrSend(config, parsed, endpoint.method, apiPath, readBody(parsed));
}

async function listCommand(config, parsed) {
  const [resource] = parsed.args;
  const basePath = resourcePath(resource);
  const result = await send(config, {
    method: "GET",
    apiPath: basePath,
    query: parseQuery(parsed.query),
    headers: parsed.headers,
    raw: parsed.raw
  });
  printJson(parsed.raw ? result : redact(result));
}

async function listModelsCommand(config, parsed) {
  const query = {
    p: "1",
    page_size: "100",
    ...parseQuery(parsed.query)
  };
  const result = await send(config, {
    method: "GET",
    apiPath: resourcePath("models"),
    query,
    headers: parsed.headers,
    raw: parsed.raw
  });
  printJson(parsed.raw ? result : redact(result));
}

async function getCommand(config, parsed) {
  const [resource, id] = parsed.args;
  if (!resource || !id) throw userError("get requires RESOURCE and ID");
  const apiPath = joinApiPath(resourcePath(resource), encodeURIComponent(id));
  const result = await send(config, {
    method: "GET",
    apiPath,
    query: parseQuery(parsed.query),
    headers: parsed.headers,
    raw: parsed.raw
  });
  printJson(parsed.raw ? result : redact(result));
}

async function mutateCommand(config, parsed) {
  const [resource, maybeId] = parsed.args;
  if (!resource) throw userError(`${parsed.command} requires RESOURCE`);
  const basePath = resourcePath(resource);
  let method;
  let apiPath = basePath;
  if (parsed.command === "create") {
    method = "POST";
  } else if (parsed.command === "update") {
    if (!maybeId) throw userError("update requires RESOURCE and ID");
    method = "PUT";
    apiPath = joinApiPath(basePath, encodeURIComponent(maybeId));
  } else {
    if (!maybeId) throw userError("delete requires RESOURCE and ID");
    method = "DELETE";
    apiPath = joinApiPath(basePath, encodeURIComponent(maybeId));
  }
  await maybeDryRunOrSend(config, parsed, method, apiPath, readBody(parsed));
}

async function maybeDryRunOrSend(config, parsed, method, apiPath, body) {
  const query = parseQuery(parsed.query);
  if (WRITE_METHODS.has(method) && !(parsed.apply && parsed.confirmReviewed)) {
    printJson({
      dryRun: true,
      message: "Write request not sent. Re-run with --apply --confirm-reviewed after reviewing.",
      request: redact({
        method,
        url: buildUrl(config.baseUrl, apiPath, query).toString(),
        headers: { ...authHeaders(config), ...parsed.headers },
        body
      })
    });
    return;
  }
  const result = await send(config, {
    method,
    apiPath,
    query,
    body,
    headers: parsed.headers,
    raw: parsed.raw
  });
  printJson(parsed.raw ? result : redact(result));
}

async function backupCommand(config, parsed) {
  const backup = {
    createdAt: new Date().toISOString(),
    baseUrl: config.baseUrl,
    resources: {}
  };
  for (const resource of BACKUP_RESOURCES) {
    try {
      backup.resources[resource] = await send(config, {
        method: "GET",
        apiPath: resourcePath(resource),
        query: parseQuery(parsed.query),
        headers: parsed.headers
      });
    } catch (error) {
      backup.resources[resource] = {
        error: true,
        message: error.message,
        status: error.status || null
      };
    }
  }
  const output = parsed.raw ? backup : redact(backup);
  const text = `${JSON.stringify(output, null, 2)}\n`;
  if (parsed.out) {
    fs.writeFileSync(parsed.out, text, "utf8");
    console.log(`Backup written to ${path.resolve(parsed.out)}`);
  } else {
    process.stdout.write(text);
  }
}

async function send(config, request) {
  if (!request.skipAuth) {
    await ensureLoginAuth(config);
  }
  const url = buildUrl(config.baseUrl, request.apiPath, request.query);
  const headers = {
    Accept: "application/json",
    ...authHeaders(config),
    ...request.headers
  };
  const init = {
    method: request.method,
    headers,
    signal: AbortSignal.timeout(config.timeoutMs)
  };
  if (request.body !== undefined && request.method !== "GET") {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(request.body);
  }

  const response = await fetch(url, init);
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  const data = contentType.includes("application/json") && text ? JSON.parse(text) : text;
  if (!response.ok) {
    const error = new Error(summarizeHttpError(response.status, data));
    error.status = response.status;
    error.details = data;
    throw error;
  }
  assertApiSuccess(data, "Request failed");
  return data;
}

async function ensureLoginAuth(config) {
  if (!config.auth || config.auth.type !== "login") return;
  if ((config.token || config.auth.cookie) && config.auth.userId) return;
  if (config.auth._loginAttempted) return;

  config.auth._loginAttempted = true;
  const { data, cookie } = await performLogin(config);
  if (cookie) config.auth.cookie = cookie;
  const token = findToken(data);
  if (token) config.token = token;
  const userId = findUserId(data);
  if (userId) config.auth.userId = userId;
  saveSession(config, data, cookie);
}

async function performLogin(config) {
  const username = process.env.NEWAPI_USERNAME || config.auth.username;
  const password = process.env.NEWAPI_PASSWORD || config.auth.password;
  if (!username || !password) {
    throw userError("Login requires auth.username/auth.password or NEWAPI_USERNAME/NEWAPI_PASSWORD.");
  }
  const url = buildUrl(config.baseUrl, "/api/user/login");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(config.timeoutMs)
  });
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  const data = contentType.includes("application/json") && text ? JSON.parse(text) : text;
  if (!response.ok) {
    const error = new Error(`Login failed: ${summarizeHttpError(response.status, data)}`);
    error.status = response.status;
    error.details = data;
    throw error;
  }
  assertApiSuccess(data, "Login failed");
  const cookie = extractSetCookie(response.headers);
  return { data, cookie };
}

function assertApiSuccess(data, prefix) {
  if (!data || typeof data !== "object") return;
  if (data.success === false) {
    const error = new Error(`${prefix}: ${data.message || data.error || "API returned success=false"}`);
    error.details = data;
    throw error;
  }
}

function authHeaders(config) {
  const headers = {};
  const token = config.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (config.auth && config.auth.cookie) headers.Cookie = config.auth.cookie;
  const userId = process.env.NEWAPI_USER_ID || (config.auth && config.auth.userId);
  if (userId) headers["New-Api-User"] = String(userId);
  return headers;
}

function buildUrl(baseUrl, apiPath, query = {}) {
  const url = new URL(apiPath, ensureTrailingSlash(baseUrl));
  for (const [key, value] of Object.entries(query || {})) {
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, item);
    } else if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function ensureTrailingSlash(value) {
  return value.endsWith("/") ? value : `${value}/`;
}

function parseQuery(entries) {
  const query = {};
  for (const entry of entries || []) {
    const index = entry.indexOf("=");
    if (index === -1) {
      query[entry] = "true";
      continue;
    }
    const key = entry.slice(0, index);
    const value = entry.slice(index + 1);
    if (query[key] === undefined) query[key] = value;
    else if (Array.isArray(query[key])) query[key].push(value);
    else query[key] = [query[key], value];
  }
  return query;
}

function readBody(parsed) {
  if (parsed.body && parsed.bodyFile) throw userError("Use either --body or --body-file, not both");
  if (parsed.bodyFile) return JSON.parse(fs.readFileSync(parsed.bodyFile, "utf8"));
  if (parsed.body) return JSON.parse(parsed.body);
  return undefined;
}

function resourcePath(resource) {
  if (!resource || !RESOURCE_PATHS[resource]) {
    const suggestion = closestResource(resource);
    const hint = suggestion ? ` Did you mean '${suggestion}'?` : "";
    throw userError(`Unknown resource '${resource}'.${hint} Use 'endpoints' to list registered endpoints, or a known resource alias.`);
  }
  return RESOURCE_PATHS[resource];
}

function closestResource(input) {
  if (!input) return null;
  const resources = Object.keys(RESOURCE_PATHS);
  let best = null;
  let bestDistance = Infinity;
  for (const resource of resources) {
    const distance = levenshtein(input, resource);
    if (distance < bestDistance) {
      best = resource;
      bestDistance = distance;
    }
  }
  return bestDistance <= 2 ? best : null;
}

function closestEndpoint(input) {
  if (!input) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const endpoint of ENDPOINTS) {
    const distance = levenshtein(input, endpoint.key);
    if (distance < bestDistance) {
      best = endpoint.key;
      bestDistance = distance;
    }
  }
  return bestDistance <= 4 ? best : null;
}

function fillPathParams(apiPath, params) {
  return apiPath.replace(/\{([^}]+)\}/g, (_, name) => {
    if (!params || params[name] === undefined) throw userError(`Missing --param ${name}=value for path ${apiPath}`);
    return encodeURIComponent(params[name]);
  });
}

function loadEndpointRegistry() {
  const registryPath = path.join(__dirname, "..", "references", "management-endpoints.json");
  try {
    return JSON.parse(fs.readFileSync(registryPath, "utf8"));
  } catch {
    return [];
  }
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function extractSetCookie(headers) {
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
  }
  const value = headers.get("set-cookie");
  return value ? value.split(/,\s*(?=[^;,]+=)/).map((cookie) => cookie.split(";")[0]).join("; ") : "";
}

function findToken(value) {
  if (!value || typeof value !== "object") return null;
  for (const [key, item] of Object.entries(value)) {
    if (/^(token|access_token|accessToken)$/i.test(key) && typeof item === "string") return item;
    const nested = findToken(item);
    if (nested) return nested;
  }
  return null;
}

function findUserId(value) {
  if (!value || typeof value !== "object") return null;
  if (value.data && typeof value.data === "object" && value.data.id !== undefined) return value.data.id;
  if (value.id !== undefined && (value.username || value.role !== undefined)) return value.id;
  return null;
}

function joinApiPath(basePath, id) {
  return `${basePath.replace(/\/+$/, "")}/${id}`;
}

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  const output = {};
  for (const [key, item] of Object.entries(value)) {
    if (SENSITIVE_RE.test(key)) output[key] = "[REDACTED]";
    else output[key] = redact(item);
  }
  return output;
}

function printJson(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function get(obj, keys) {
  return keys.reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

function summarizeHttpError(status, data) {
  if (status === 401) return "Unauthorized. Check admin token, login state, or Authorization header.";
  if (status === 403) return "Forbidden. The authenticated user may not have administrator permission.";
  if (typeof data === "string") return data.slice(0, 300) || `Request failed with status ${status}`;
  if (data && typeof data === "object") return data.message || data.error || `Request failed with status ${status}`;
  return `Request failed with status ${status}`;
}

function userError(message, exitCode = 1) {
  const error = new Error(message);
  error.exitCode = exitCode;
  return error;
}

if (require.main === module) {
  main();
}

module.exports = {
  parseArgs,
  redact,
  buildUrl,
  resourcePath,
  closestResource,
  defaultConfigPath,
  defaultSessionPath
};
