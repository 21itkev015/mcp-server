param(
  [Parameter(Mandatory = $true)] [string]$BaseUrl,
  [Parameter(Mandatory = $true)] [string]$ApiKey
)

$headers = @{
  Accept = "application/json, text/event-stream"
  "x-api-key" = $ApiKey
}

$init = '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","clientInfo":{"name":"azure-smoke","version":"1.0.0"},"capabilities":{}}}'
Invoke-WebRequest -Uri "$BaseUrl/mcp" -Method POST -Headers $headers -ContentType 'application/json' -Body $init -UseBasicParsing | Select-Object -ExpandProperty Content
