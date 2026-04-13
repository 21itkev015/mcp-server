import { apiKeys, authRequired, envPath, mongoUri, port } from "./src/config/environment.js";
import { closeMongo, connectMongo } from "./src/config/mongo.js";
import { createHttpApp } from "./src/server/createHttpApp.js";
import { createMcpServer } from "./src/server/createMcpServer.js";

if (!mongoUri) {
  throw new Error(`Missing MONGO_URI. Expected it in ${envPath}`);
}

if (authRequired && apiKeys.length === 0) {
  throw new Error("MCP auth is enabled, but no API key is configured. Set MCP_API_KEYS or MCP_API_KEY.");
}

const { database } = await connectMongo(mongoUri);
const app = createHttpApp({
  createServer: () => createMcpServer(database),
  db: database,
  auth: {
    authRequired,
    apiKeys,
  },
});

const listener = app.listen(port, () => {
  console.log(`ArihantShop MCP server listening on port ${port}`);
  console.log(`Using env file: ${envPath}`);
  console.log(`MCP auth: ${authRequired ? "enabled" : "disabled"}`);
});

async function shutdown() {
  listener.close(async () => {
    await closeMongo();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);