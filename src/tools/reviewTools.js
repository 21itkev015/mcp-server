import * as z from "zod/v4";

export function registerReviewTools(server, db) {
  const reviewsCollection = db.collection("reviews");

  server.registerTool(
    "review_summary",
    {
      description: "Summarizes ArihantShop review activity and rating quality.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const [summary] = await reviewsCollection
        .aggregate([
          {
            $group: {
              _id: null,
              reviewCount: { $sum: 1 },
              averageRating: { $avg: "$rating" },
              verifiedCount: { $sum: { $cond: [{ $eq: ["$isVerifiedPurchase", true] }, 1, 0] } },
              pendingCount: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
              approvedCount: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
              rejectedCount: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
              helpfulVotes: { $sum: { $ifNull: ["$helpfulVotes", 0] } },
            },
          },
        ])
        .toArray();

      const topProducts = await reviewsCollection
        .aggregate([
          {
            $group: {
              _id: "$product",
              reviewCount: { $sum: 1 },
              averageRating: { $avg: "$rating" },
              helpfulVotes: { $sum: { $ifNull: ["$helpfulVotes", 0] } },
            },
          },
          { $sort: { averageRating: -1, reviewCount: -1 } },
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

      if (!summary && !topProducts.length) {
        return {
          content: [{ type: "text", text: "No reviews found." }],
        };
      }

      const lines = [
        `Review summary:`,
        `reviewCount: ${summary?.reviewCount ?? 0}`,
        `averageRating: ${Number(summary?.averageRating ?? 0).toFixed(2)}`,
        `verifiedCount: ${summary?.verifiedCount ?? 0}`,
        `pendingCount: ${summary?.pendingCount ?? 0}`,
        `approvedCount: ${summary?.approvedCount ?? 0}`,
        `rejectedCount: ${summary?.rejectedCount ?? 0}`,
        `helpfulVotes: ${summary?.helpfulVotes ?? 0}`,
        `topReviewedProducts:`,
      ];

      topProducts.forEach((entry, index) => {
        lines.push(`${index + 1}. ${entry.product?.name || "n/a"} | reviews: ${entry.reviewCount ?? 0} | avgRating: ${Number(entry.averageRating ?? 0).toFixed(2)} | helpfulVotes: ${entry.helpfulVotes ?? 0}`);
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );
}
