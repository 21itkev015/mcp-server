# Push + Horizon (Prefect) Checklist

Use this before pushing to GitHub and deploying on Horizon.

## 1) GitHub pre-push

1. Ensure no real secrets are committed.
2. Keep only template env files in repo:
   - `.env.example`
   - `.env.fastmcp.example`
3. Confirm `.venv/` and `.env` are ignored by git.

## 2) Local smoke test

```bash
uv sync
uv run --project . python -m fastmcp_app.main
```

Expected startup endpoint:
- `http://0.0.0.0:3000/mcp`

If port 3000 is already busy, set a different `MCP_PORT`.

## 3) Horizon deployment settings

Repository root:
- `mcp-server`

Start command:
```bash
uv run python -m fastmcp_app.main
```

Required environment variable:
- `MONGO_URI`

Optional environment variables:
- `MCP_PORT` (default `3000`)
- `MCP_AUTH_REQUIRED`
- `MCP_API_KEYS`
- `NODE_ENV`

## 4) Post-deploy verification

1. Check server boot logs for `streamable-http` startup.
2. Run `db_health` tool.
3. Run `collection_overview` tool.
4. Run one business tool (`search_products`) with a simple query.

## 5) Name clarification

The platform URL shown by FastMCP banner is:
- `https://horizon.prefect.io`

If you meant `horizon.perfect`, that is likely a typo.
