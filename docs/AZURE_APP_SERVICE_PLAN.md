# Azure App Service Plan

## Recommendation
Yes, Azure App Service is a good choice for this MCP server if you want a simple managed deployment with a public HTTPS endpoint and minimal infrastructure work.

## Best fit
Use **App Service for Linux with a custom Docker container**.

Why this fits well:
- The server already exposes `/health` for App Service health checks.
- The service is a standard Node.js container, so App Service can host it cleanly.
- You can keep MongoDB credentials in App Service application settings or Key Vault.
- It is simpler than ECS/Fargate if you are already on Azure.

## When to choose something else
- Choose **Azure Container Apps** if you want lighter container ops and autoscaling.
- Choose **AKS** only if you need full Kubernetes control.
- Choose **Azure App Service** if you want the fastest path to production with low operational overhead.

## Deployment steps
1. Build and push the Docker image to Azure Container Registry.
2. Create an App Service Linux Web App using the container image.
3. Set application settings:
   - `NODE_ENV=production`
   - `MONGO_URI`
   - `MCP_PORT=3000`
   - `MCP_AUTH_REQUIRED=true`
   - `MCP_API_KEYS=<comma-separated-random-keys>`
4. Configure the health check path to `/health`.
5. Verify `/mcp` with a protocol-compliant client and API key.

## Deployment artifacts in this repo
- Script: [deploy/azure/deploy-appservice.ps1](../deploy/azure/deploy-appservice.ps1)
- App settings template: [deploy/azure/appsettings.example.json](../deploy/azure/appsettings.example.json)
- Auth smoke test: [deploy/azure/test-auth.ps1](../deploy/azure/test-auth.ps1)

The deployment script provisions resource group + ACR + App Service, builds/pushes the image, configures app settings, configures health check, and restarts the app.

## Security notes
- Do not rely on the backend `.env` file in production.
- Move `MONGO_URI` to App Service configuration or Azure Key Vault.
- `/mcp` now supports API-key auth and should run with `MCP_AUTH_REQUIRED=true` in production.
- Restrict MongoDB network access to the App Service outbound IPs or use private networking.

## Operational notes
- The current server is already split into modules, which makes App Service updates safer.
- The MongoDB connection is initialized once at startup and reused across tools.
- The health endpoint is a good fit for App Service probes.
