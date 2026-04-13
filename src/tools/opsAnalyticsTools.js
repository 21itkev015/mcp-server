import * as z from "zod/v4";

export function registerOpsAnalyticsTools(server, db) {
  const usersCollection = db.collection("users");
  const chatbotUsagesCollection = db.collection("chatbotusages");
  const productAnalyticsCollection = db.collection("productanalytics");

  server.registerTool(
    "user_summary",
    {
      description: "Summarizes user growth and account health for a recent time window.",
      inputSchema: {
        days: z.number().int().min(1).max(365).default(30),
      },
    },
    async ({ days }) => {
      const since = new Date();
      since.setDate(since.getDate() - days);

      const [summary] = await usersCollection
        .aggregate([
          {
            $group: {
              _id: null,
              totalUsers: { $sum: 1 },
              newUsers: { $sum: { $cond: [{ $gte: ["$createdAt", since] }, 1, 0] } },
              verifiedUsers: { $sum: { $cond: [{ $eq: ["$isEmailVerified", true] }, 1, 0] } },
              adminUsers: { $sum: { $cond: [{ $eq: ["$isAdmin", true] }, 1, 0] } },
              subscribedUsers: { $sum: { $cond: [{ $eq: ["$isSubscribed", true] }, 1, 0] } },
              googleAuthUsers: { $sum: { $cond: [{ $eq: ["$authProvider", "google"] }, 1, 0] } },
              recentLogins: { $sum: { $cond: [{ $gte: ["$lastLogin", since] }, 1, 0] } },
            },
          },
        ])
        .toArray();

      if (!summary) {
        return {
          content: [{ type: "text", text: "No user data found." }],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: [
              `User summary for last ${days} day(s):`,
              `totalUsers: ${summary.totalUsers ?? 0}`,
              `newUsers: ${summary.newUsers ?? 0}`,
              `verifiedUsers: ${summary.verifiedUsers ?? 0}`,
              `adminUsers: ${summary.adminUsers ?? 0}`,
              `subscribedUsers: ${summary.subscribedUsers ?? 0}`,
              `googleAuthUsers: ${summary.googleAuthUsers ?? 0}`,
              `recentLogins: ${summary.recentLogins ?? 0}`,
            ].join("\n"),
          },
        ],
      };
    }
  );

  server.registerTool(
    "chatbot_usage_summary",
    {
      description: "Summarizes chatbot traffic, latency, and endpoint usage for a recent time window.",
      inputSchema: {
        days: z.number().int().min(1).max(365).default(30),
      },
    },
    async ({ days }) => {
      const since = new Date();
      since.setDate(since.getDate() - days);

      const [summary] = await chatbotUsagesCollection
        .aggregate([
          { $match: { createdAt: { $gte: since } } },
          {
            $group: {
              _id: null,
              totalInteractions: { $sum: 1 },
              avgResponseTimeMs: { $avg: "$responseTime" },
              authenticatedCount: { $sum: { $cond: [{ $eq: ["$isAuthenticated", true] }, 1, 0] } },
              anonymousCount: { $sum: { $cond: [{ $eq: ["$isAuthenticated", false] }, 1, 0] } },
              aiUsedCount: { $sum: { $cond: [{ $eq: ["$aiUsed", true] }, 1, 0] } },
              errorCount: { $sum: { $cond: [{ $ifNull: ["$error", false] }, 1, 0] } },
            },
          },
        ])
        .toArray();

      const endpointBreakdown = await chatbotUsagesCollection
        .aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: "$endpoint", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray();

      if (!summary) {
        return {
          content: [{ type: "text", text: `No chatbot usage found in last ${days} day(s).` }],
        };
      }

      const endpointLines = endpointBreakdown.map((item) => `${item._id}: ${item.count}`);

      return {
        content: [
          {
            type: "text",
            text: [
              `Chatbot usage summary for last ${days} day(s):`,
              `totalInteractions: ${summary.totalInteractions ?? 0}`,
              `avgResponseTimeMs: ${Math.round(summary.avgResponseTimeMs ?? 0)}`,
              `authenticatedCount: ${summary.authenticatedCount ?? 0}`,
              `anonymousCount: ${summary.anonymousCount ?? 0}`,
              `aiUsedCount: ${summary.aiUsedCount ?? 0}`,
              `errorCount: ${summary.errorCount ?? 0}`,
              `endpointBreakdown:`,
              ...endpointLines,
            ].join("\n"),
          },
        ],
      };
    }
  );

  server.registerTool(
    "product_analytics_summary",
    {
      description: "Summarizes product analytics KPIs and top products by revenue/views.",
      inputSchema: {
        days: z.number().int().min(1).max(365).default(30),
        limit: z.number().int().min(1).max(20).default(10),
      },
    },
    async ({ days, limit }) => {
      const since = new Date();
      since.setDate(since.getDate() - days);

      const [summary] = await productAnalyticsCollection
        .aggregate([
          { $match: { date: { $gte: since } } },
          {
            $group: {
              _id: null,
              totalViews: { $sum: { $ifNull: ["$views", 0] } },
              totalUniqueViews: { $sum: { $ifNull: ["$uniqueViews", 0] } },
              totalClicks: { $sum: { $ifNull: ["$clicks", 0] } },
              totalPurchases: { $sum: { $ifNull: ["$purchases", 0] } },
              totalRevenue: { $sum: { $ifNull: ["$revenue", 0] } },
            },
          },
        ])
        .toArray();

      const topProducts = await productAnalyticsCollection
        .aggregate([
          { $match: { date: { $gte: since } } },
          {
            $group: {
              _id: "$product",
              views: { $sum: { $ifNull: ["$views", 0] } },
              purchases: { $sum: { $ifNull: ["$purchases", 0] } },
              revenue: { $sum: { $ifNull: ["$revenue", 0] } },
            },
          },
          { $sort: { revenue: -1, views: -1 } },
          { $limit: limit },
          {
            $lookup: {
              from: "products",
              localField: "_id",
              foreignField: "_id",
              as: "product",
            },
          },
          { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
        ])
        .toArray();

      if (!summary) {
        return {
          content: [{ type: "text", text: `No product analytics found in last ${days} day(s).` }],
        };
      }

      const conversionRate = summary.totalViews > 0 ? ((summary.totalPurchases / summary.totalViews) * 100).toFixed(2) : "0.00";
      const lines = topProducts.map((item, index) => {
        return `${index + 1}. ${item.product?.name || "n/a"} | views: ${item.views ?? 0} | purchases: ${item.purchases ?? 0} | revenue: ${item.revenue ?? 0}`;
      });

      return {
        content: [
          {
            type: "text",
            text: [
              `Product analytics summary for last ${days} day(s):`,
              `totalViews: ${summary.totalViews ?? 0}`,
              `totalUniqueViews: ${summary.totalUniqueViews ?? 0}`,
              `totalClicks: ${summary.totalClicks ?? 0}`,
              `totalPurchases: ${summary.totalPurchases ?? 0}`,
              `totalRevenue: ${summary.totalRevenue ?? 0}`,
              `conversionRatePercent: ${conversionRate}`,
              `topProducts:`,
              ...lines,
            ].join("\n"),
          },
        ],
      };
    }
  );
}
