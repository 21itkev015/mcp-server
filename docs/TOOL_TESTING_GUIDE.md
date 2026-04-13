# MCP Full Flow Testing Guide

## 1. Prepare required env variables
The MCP service uses these variables:
- `MONGO_URI`
- `MCP_PORT` (default `3000`)
- `MCP_AUTH_REQUIRED` (`true` in production)
- `MCP_API_KEYS` (comma-separated keys)

The service now prefers `mcp-server/.env` and falls back to `ArihantShop-Website/backend/.env`.

## 2. Start the service locally
From repo root:

```powershell
cd mcp-server
node server.js
```

Expected startup logs:
- `ArihantShop MCP server listening on port 3000`
- `MCP auth: enabled` (or disabled)

## 3. Verify health endpoint
```powershell
Invoke-WebRequest -Uri http://localhost:3000/health -UseBasicParsing | Select-Object -ExpandProperty Content
```

## 4. Verify auth behavior
Without key (should return 401 when auth enabled):

```powershell
$headers = @{ Accept = 'application/json, text/event-stream' }
$init = '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","clientInfo":{"name":"auth-test","version":"1.0.0"},"capabilities":{}}}'
Invoke-WebRequest -Uri http://localhost:3000/mcp -Method POST -Headers $headers -ContentType 'application/json' -Body $init -UseBasicParsing
```

With API key (should succeed):

```powershell
$headers = @{ Accept = 'application/json, text/event-stream'; 'x-api-key' = 'dev-local-key-change-me' }
$init = '{"jsonrpc":"2.0","id":2,"method":"initialize","params":{"protocolVersion":"2024-11-05","clientInfo":{"name":"auth-test","version":"1.0.0"},"capabilities":{}}}'
Invoke-WebRequest -Uri http://localhost:3000/mcp -Method POST -Headers $headers -ContentType 'application/json' -Body $init -UseBasicParsing | Select-Object -ExpandProperty Content
```

## 5. Run all tool smoke tests (recommended)
From `mcp-server`:

```powershell
./scripts/test-all-tools.ps1 -BaseUrl http://localhost:3000 -ApiKey dev-local-key-change-me
```

## 6. Manual single-tool call template
```powershell
$headers = @{ Accept = 'application/json, text/event-stream'; 'x-api-key' = 'dev-local-key-change-me' }
$payload = '{"jsonrpc":"2.0","id":99,"method":"tools/call","params":{"name":"order_summary","arguments":{"days":30}}}'
Invoke-WebRequest -Uri http://localhost:3000/mcp -Method POST -Headers $headers -ContentType 'application/json' -Body $payload -UseBasicParsing | Select-Object -ExpandProperty Content
```

## 7. Tool coverage checklist
Core:
- `db_health`
- `service_info`
- `search_instructions`

Catalog and inventory:
- `search_products`
- `low_stock_products`
- `top_selling_products`
- `category_summary`
- `product_insights`

Orders and brands:
- `order_summary`
- `recent_orders`
- `brand_summary`

Trust, promotions, intent:
- `review_summary`
- `coupon_status`
- `wishlist_trends`

Operations analytics:
- `user_summary`
- `chatbot_usage_summary`
- `product_analytics_summary`

## 8. Azure production verification
After Azure deployment:
1. Verify `/health` returns `ok: true`.
2. Verify `/mcp` denies unauthenticated calls (`401`) when `MCP_AUTH_REQUIRED=true`.
3. Verify `/mcp` initialize succeeds with `x-api-key`.
4. Run `test-all-tools.ps1` against Azure URL.
