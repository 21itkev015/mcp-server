param(
  [string]$BaseUrl = "http://localhost:3000",
  [string]$ApiKey = "kvs3478"
)

$ErrorActionPreference = "Stop"

$headers = @{
  Accept = "application/json, text/event-stream"
  "x-api-key" = $ApiKey
}

function Invoke-McpCall {
  param(
    [int]$Id,
    [string]$Method,
    [hashtable]$Params
  )

  $payload = @{
    jsonrpc = "2.0"
    id = $Id
    method = $Method
    params = $Params
  } | ConvertTo-Json -Depth 10 -Compress

  Invoke-WebRequest -Uri "$BaseUrl/mcp" -Method POST -Headers $headers -ContentType "application/json" -Body $payload -UseBasicParsing | Select-Object -ExpandProperty Content
}

Write-Host "[1/4] Checking health..."
Invoke-WebRequest -Uri "$BaseUrl/health" -UseBasicParsing | Select-Object -ExpandProperty Content

Write-Host "[2/4] Initializing MCP..."
Invoke-McpCall -Id 1 -Method "initialize" -Params @{
  protocolVersion = "2024-11-05"
  clientInfo = @{ name = "tool-smoke-test"; version = "1.0.0" }
  capabilities = @{}
}

$tests = @(
  @{ id = 10; name = "db_health"; args = @{} },
  @{ id = 11; name = "service_info"; args = @{} },
  @{ id = 12; name = "search_instructions"; args = @{} },
  @{ id = 13; name = "search_products"; args = @{ query = "charger"; limit = 5 } },
  @{ id = 14; name = "low_stock_products"; args = @{ threshold = 10; limit = 5 } },
  @{ id = 15; name = "top_selling_products"; args = @{ limit = 5 } },
  @{ id = 16; name = "category_summary"; args = @{ limit = 5 } },
  @{ id = 17; name = "product_insights"; args = @{ query = "audio"; limit = 5 } },
  @{ id = 18; name = "order_summary"; args = @{ days = 30 } },
  @{ id = 19; name = "recent_orders"; args = @{ limit = 5 } },
  @{ id = 20; name = "brand_summary"; args = @{ limit = 5 } },
  @{ id = 21; name = "review_summary"; args = @{ limit = 5 } },
  @{ id = 22; name = "coupon_status"; args = @{ limit = 5 } },
  @{ id = 23; name = "wishlist_trends"; args = @{ limit = 5 } },
  @{ id = 24; name = "user_summary"; args = @{ days = 30 } },
  @{ id = 25; name = "chatbot_usage_summary"; args = @{ days = 30 } },
  @{ id = 26; name = "product_analytics_summary"; args = @{ days = 30; limit = 5 } }
)

Write-Host "[3/4] Running tool calls..."
foreach ($test in $tests) {
  Write-Host "- tools/call => $($test.name)"
  $result = Invoke-McpCall -Id $test.id -Method "tools/call" -Params @{
    name = $test.name
    arguments = $test.args
  }
  Write-Host $result
}

Write-Host "[4/4] Completed tool smoke tests."
