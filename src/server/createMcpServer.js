import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerBrandTools } from "../tools/brandTools.js";
import { registerCatalogTools } from "../tools/catalogTools.js";
import { registerCouponTools } from "../tools/couponTools.js";
import { registerOpsAnalyticsTools } from "../tools/opsAnalyticsTools.js";
import { registerOrderTools } from "../tools/orderTools.js";
import { registerProductTools } from "../tools/productTools.js";
import { registerReviewTools } from "../tools/reviewTools.js";
import { registerWishlistTools } from "../tools/wishlistTools.js";

export function createMcpServer(db) {
  const server = new McpServer({
    name: "arihantshop-mcp-server",
    version: "1.0.0",
  });

  server.registerTool(
    "db_health",
    {
      description: "Checks MongoDB connectivity for ArihantShop.",
      inputSchema: {},
    },
    async () => {
      await db.command({ ping: 1 });
      return {
        content: [
          {
            type: "text",
            text: `MongoDB connected. Database: ${db.databaseName}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "service_info",
    {
      description: "Returns deployment and runtime information for the ArihantShop MCP service.",
      inputSchema: {},
    },
    async () => {
      return {
        content: [
          {
            type: "text",
            text: [
              `service: ArihantShop MCP`,
              `database: ${db.databaseName}`,
              `mode: streamable-http`,
              `collections: brands, products, orders, reviews, coupons, wishlists, users, chatbotusages, productanalytics`,
            ].join("\n"),
          },
        ],
      };
    }
  );

  server.registerTool(
    "search_instructions",
    {
      description: "Returns a short operating checklist for using the MCP service with ArihantShop.",
      inputSchema: {},
    },
    async () => {
      return {
        content: [
          {
            type: "text",
            text: [
              `Use search_products for catalog lookup.`,
              `Use low_stock_products for inventory checks.`,
              `Use top_selling_products for merchandising decisions.`,
              `Use order_summary and recent_orders for operations review.`,
              `Use brand_summary for catalog coverage.`,
              `Use category_summary and product_insights for catalog analytics.`,
              `Use review_summary for review health.`,
              `Use coupon_status for promo monitoring.`,
              `Use wishlist_trends for intent signals.`,
              `Use user_summary, chatbot_usage_summary, and product_analytics_summary for operations analytics.`,
            ].join("\n"),
          },
        ],
      };
    }
  );

  registerCatalogTools(server, db);
  registerProductTools(server, db);
  registerOrderTools(server, db);
  registerBrandTools(server, db);
  registerReviewTools(server, db);
  registerCouponTools(server, db);
  registerWishlistTools(server, db);
  registerOpsAnalyticsTools(server, db);

  return server;
}
