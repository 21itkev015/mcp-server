import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpAuthMiddleware } from "../middleware/mcpAuth.js";

export function createHttpApp({ createServer, db, auth }) {
  const app = createMcpExpressApp();
  const mcpAuthMiddleware = createMcpAuthMiddleware(auth);

  app.post("/mcp", mcpAuthMiddleware, async (req, res) => {
    const server = createServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error("MCP request failed:", error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Internal server error",
          },
          id: null,
        });
      }
    } finally {
      await transport.close();
      await server.close();
    }
  });

  app.get("/health", async (_req, res) => {
    try {
      await db.command({ ping: 1 });
      res.json({ ok: true, service: "arihantshop-mcp", db: db.databaseName });
    } catch {
      res.status(500).json({ ok: false, service: "arihantshop-mcp" });
    }
  });

  app.get("/", (_req, res) => {
    res.json({
      service: "arihantshop-mcp",
      status: "running",
      routes: ["/health", "/mcp"],
    });
  });

  return app;
}
