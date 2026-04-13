# AWS Deployment Plan

## Recommended path
Use AWS App Runner for the MCP service if you want the simplest managed deployment. It works well for a Node.js container, gives you a public HTTPS URL, and keeps the setup close to the current Express + MCP code.

## Why App Runner
- Minimal infrastructure work
- Automatic HTTPS
- Easy redeploys from a container image
- Good fit for a small internal service like this MCP endpoint

## Alternative
If you need more control over networking, storage, or service discovery, use ECS Fargate or Elastic Beanstalk instead.

## Required environment variables
- `MONGO_URI`
- `MCP_PORT` with default `3000`

## Deployment shape
1. Build the `mcp-server` container.
2. Push the image to Amazon ECR.
3. Create an App Runner service from the ECR image.
4. Set `MONGO_URI` in the App Runner environment.
5. Point the health check at `/health`.

## Notes for this repo
- The service already exposes `/health` for platform health checks.
- The MCP endpoint is `/mcp` and uses streamable HTTP.
- The MongoDB connection is loaded from the ArihantShop backend `.env` locally, but in AWS you should store the value in App Runner environment variables or AWS Secrets Manager.

## Security follow-up
Before exposing this publicly, add one of:
- API key auth on `/mcp`
- VPC-only access to the MongoDB cluster
- AWS Secrets Manager for the database URI

## Suggested next step
If you want, I can add a container entrypoint and AWS-ready Docker notes next so App Runner deployment is one command away.
