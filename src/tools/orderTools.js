import * as z from "zod/v4";

export function registerOrderTools(server, db) {
  const ordersCollection = db.collection("orders");

  server.registerTool(
    "order_summary",
    {
      description: "Summarizes ArihantShop orders by status, payment state, and revenue.",
      inputSchema: {
        days: z.number().int().min(1).max(365).default(30),
      },
    },
    async ({ days }) => {
      const since = new Date();
      since.setDate(since.getDate() - days);

      const [summary] = await ordersCollection
        .aggregate([
          { $match: { createdAt: { $gte: since } } },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              paidOrders: { $sum: { $cond: [{ $eq: ["$isPaid", true] }, 1, 0] } },
              pendingOrders: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
              processingOrders: { $sum: { $cond: [{ $eq: ["$status", "processing"] }, 1, 0] } },
              shippedOrders: { $sum: { $cond: [{ $eq: ["$status", "shipped"] }, 1, 0] } },
              deliveredOrders: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
              cancelledOrders: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
              revenue: { $sum: { $cond: [{ $eq: ["$isPaid", true] }, { $ifNull: ["$totalAmount", 0] }, 0] } },
            },
          },
        ])
        .toArray();

      if (!summary) {
        return {
          content: [{ type: "text", text: `No orders found in the last ${days} day(s).` }],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: [
              `Order summary for last ${days} day(s):`,
              `totalOrders: ${summary.totalOrders ?? 0}`,
              `paidOrders: ${summary.paidOrders ?? 0}`,
              `pendingOrders: ${summary.pendingOrders ?? 0}`,
              `processingOrders: ${summary.processingOrders ?? 0}`,
              `shippedOrders: ${summary.shippedOrders ?? 0}`,
              `deliveredOrders: ${summary.deliveredOrders ?? 0}`,
              `cancelledOrders: ${summary.cancelledOrders ?? 0}`,
              `revenue: ${summary.revenue ?? 0}`,
            ].join("\n"),
          },
        ],
      };
    }
  );

  server.registerTool(
    "recent_orders",
    {
      description: "Shows recent orders with status, payment state, and amounts.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const orders = await ordersCollection
        .find({})
        .project({ createdAt: 1, status: 1, isPaid: 1, totalAmount: 1, invoiceNumber: 1, shipping: 1 })
        .sort({ createdAt: -1 })
        .limit(limit)
        .toArray();

      if (!orders.length) {
        return {
          content: [{ type: "text", text: "No orders found." }],
        };
      }

      const lines = orders.map((order, index) => {
        const createdAt = order.createdAt ? new Date(order.createdAt).toISOString() : "n/a";
        return `${index + 1}. invoice: ${order.invoiceNumber || "n/a"} | status: ${order.status || "n/a"} | paid: ${order.isPaid ? "yes" : "no"} | amount: ${order.totalAmount ?? 0} | shipping: ${order.shipping ?? 0} | createdAt: ${createdAt}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );
}
