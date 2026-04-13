# ArihantShop MCP Migration to uv + FastMCP

This folder now includes a Python FastMCP implementation under `fastmcp_app/` while keeping the existing Node server intact for rollback.

## What was added

- `pyproject.toml`
  - uv-compatible Python project definition.
- `fastmcp_app/main.py`
  - FastMCP server with Mongo-backed tools mapped from the Node implementation.
- `fastmcp_app/settings.py`
  - `.env` loading and runtime settings validation.
- `fastmcp_app/formatters.py`
  - Formatting helpers used by tool responses.
- `.env.fastmcp.example`
  - Example environment variables for FastMCP runtime.

## Async implementation status

- All MCP tool handlers are now async (`async def`).
- Mongo operations are executed via `asyncio.to_thread(...)` wrappers so the FastMCP event loop is not blocked by database I/O.
- This gives practical concurrency gains immediately, without a breaking database driver swap.
- Added operational tools:
  - `collection_overview`
  - `mcp_capabilities`

## Tool parity covered

- `db_health`
- `service_info`
- `search_instructions`
- `search_products`
- `low_stock_products`
- `top_selling_products`
- `category_summary`
- `product_insights`
- `order_summary`
- `recent_orders`
- `brand_summary`
- `review_summary`
- `coupon_status`
- `wishlist_trends`
- `user_summary`
- `chatbot_usage_summary`
- `product_analytics_summary`

## Local run with uv

1. Install uv if needed.
2. From this folder, create `.env` (or reuse existing one with `MONGO_URI`).
3. Install dependencies:

```bash
uv sync
```

4. Run FastMCP server:

```bash
uv run python -m fastmcp_app.main
```

Default endpoint uses streamable HTTP on port `MCP_PORT` (default `3000`).

## GitHub + FastMCP Cloud plan

Yes, your plan is good:

1. Push this folder to GitHub.
2. Connect the repo in FastMCP Cloud.
3. Configure runtime command:

```bash
uv run python -m fastmcp_app.main
```

4. Set secrets in FastMCP Cloud:
   - `MONGO_URI`
   - `MCP_PORT` (optional)
   - Any additional auth-related vars if you keep them.

## Recommended cleanup after validation

Once FastMCP version is verified in staging:

1. Keep Node server as fallback for one release.
2. Move Node files to a `legacy-node/` folder (or remove later).
3. Keep docs and deployment scripts aligned to Python entrypoint.
