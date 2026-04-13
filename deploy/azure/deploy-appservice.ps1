param(
  [Parameter(Mandatory = $true)] [string]$SubscriptionId,
  [Parameter(Mandatory = $true)] [string]$ResourceGroup,
  [Parameter(Mandatory = $true)] [string]$Location,
  [Parameter(Mandatory = $true)] [string]$AcrName,
  [Parameter(Mandatory = $true)] [string]$WebAppName,
  [Parameter(Mandatory = $true)] [string]$MongoUri,
  [Parameter(Mandatory = $true)] [string]$McpApiKeys
)

$ErrorActionPreference = "Stop"

$ImageTag = "latest"
$RegistryLoginServer = "$AcrName.azurecr.io"
$ImageName = "$RegistryLoginServer/arihantshop-mcp:$ImageTag"
$PlanName = "$WebAppName-plan"

Write-Host "Setting Azure subscription..."
az account set --subscription $SubscriptionId

Write-Host "Ensuring resource group exists..."
az group create --name $ResourceGroup --location $Location | Out-Null

Write-Host "Ensuring ACR exists..."
az acr create --resource-group $ResourceGroup --name $AcrName --sku Basic --admin-enabled true | Out-Null

Write-Host "Building and pushing container image with ACR build..."
az acr build --registry $AcrName --image "arihantshop-mcp:$ImageTag" .

Write-Host "Ensuring App Service plan exists..."
az appservice plan create --name $PlanName --resource-group $ResourceGroup --is-linux --sku B1 | Out-Null

Write-Host "Ensuring Web App exists..."
az webapp create --resource-group $ResourceGroup --plan $PlanName --name $WebAppName --deployment-container-image-name $ImageName | Out-Null

Write-Host "Configuring app settings..."
az webapp config appsettings set --resource-group $ResourceGroup --name $WebAppName --settings NODE_ENV=production MCP_PORT=3000 MCP_AUTH_REQUIRED=true MONGO_URI="$MongoUri" MCP_API_KEYS="$McpApiKeys" | Out-Null

Write-Host "Configuring health check path..."
az webapp config set --resource-group $ResourceGroup --name $WebAppName --generic-configurations '{"healthCheckPath":"/health"}' | Out-Null

Write-Host "Configuring container registry auth..."
$AcrUser = az acr credential show --name $AcrName --query username -o tsv
$AcrPass = az acr credential show --name $AcrName --query passwords[0].value -o tsv
az webapp config container set --resource-group $ResourceGroup --name $WebAppName --docker-custom-image-name $ImageName --docker-registry-server-url "https://$RegistryLoginServer" --docker-registry-server-user $AcrUser --docker-registry-server-password $AcrPass | Out-Null

Write-Host "Restarting web app..."
az webapp restart --resource-group $ResourceGroup --name $WebAppName | Out-Null

$HostName = az webapp show --resource-group $ResourceGroup --name $WebAppName --query defaultHostName -o tsv
Write-Host "Deployment complete: https://$HostName"
Write-Host "Health URL: https://$HostName/health"
Write-Host "MCP URL: https://$HostName/mcp"
