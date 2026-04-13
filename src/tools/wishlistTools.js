import * as z from "zod/v4";

export function registerWishlistTools(server, db) {
  const wishlistsCollection = db.collection("wishlists");

  server.registerTool(
    "wishlist_trends",
    {
      description: "Shows the products that appear most often in ArihantShop wishlists.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const products = await wishlistsCollection
        .aggregate([
          { $unwind: "$items" },
          {
            $group: {
              _id: "$items.product",
              wishlistCount: { $sum: 1 },
              recentAdditions: { $sum: 1 },
            },
          },
          { $sort: { wishlistCount: -1 } },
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

      if (!products.length) {
        return {
          content: [{ type: "text", text: "No wishlist data found." }],
        };
      }

      const lines = products.map((entry, index) => {
        return `${index + 1}. ${entry.product?.name || "n/a"} | wishlistCount: ${entry.wishlistCount ?? 0} | category: ${entry.product?.category || "n/a"} | price: ${entry.product?.price ?? "n/a"}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );
}
