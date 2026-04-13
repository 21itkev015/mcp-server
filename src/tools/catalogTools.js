import * as z from "zod/v4";

export function registerCatalogTools(server, db) {
  const productsCollection = db.collection("products");

  server.registerTool(
    "category_summary",
    {
      description: "Summarizes product distribution, stock, and pricing by category.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const categories = await productsCollection
        .aggregate([
          {
            $group: {
              _id: "$category",
              productCount: { $sum: 1 },
              activeCount: { $sum: { $cond: [{ $eq: ["$isActive", true] }, 1, 0] } },
              featuredCount: { $sum: { $cond: [{ $eq: ["$isFeatured", true] }, 1, 0] } },
              totalStock: { $sum: { $ifNull: ["$stock", 0] } },
              averagePrice: { $avg: "$price" },
              totalSalesCount: { $sum: { $ifNull: ["$salesCount", 0] } },
            },
          },
          { $sort: { productCount: -1, totalSalesCount: -1, _id: 1 } },
          { $limit: limit },
        ])
        .toArray();

      if (!categories.length) {
        return {
          content: [{ type: "text", text: "No categories found." }],
        };
      }

      const lines = categories.map((category, index) => {
        return `${index + 1}. ${category._id || "n/a"} | products: ${category.productCount ?? 0} | active: ${category.activeCount ?? 0} | featured: ${category.featuredCount ?? 0} | stock: ${category.totalStock ?? 0} | avgPrice: ${Math.round(category.averagePrice ?? 0)} | salesCount: ${category.totalSalesCount ?? 0}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );

  server.registerTool(
    "product_insights",
    {
      description: "Returns a compact product health view for a search term or category.",
      inputSchema: {
        query: z.string().min(1),
        limit: z.number().int().min(1).max(20).default(5),
      },
    },
    async ({ query, limit }) => {
      const regex = new RegExp(query, "i");
      const products = await productsCollection
        .find({
          $or: [{ name: regex }, { category: regex }, { brandName: regex }, { modelName: regex }],
        })
        .project({ name: 1, category: 1, brandName: 1, modelName: 1, price: 1, stock: 1, averageRating: 1, totalReviews: 1, salesCount: 1 })
        .sort({ salesCount: -1, averageRating: -1, updatedAt: -1 })
        .limit(limit)
        .toArray();

      if (!products.length) {
        return {
          content: [{ type: "text", text: "No product insights found." }],
        };
      }

      const lines = products.map((product, index) => {
        const brand = Array.isArray(product.brandName) ? product.brandName.join(", ") : product.brandName || "n/a";
        const model = Array.isArray(product.modelName) ? product.modelName.join(", ") : product.modelName || "n/a";
        return `${index + 1}. ${product.name} | category: ${product.category || "n/a"} | brand: ${brand} | model: ${model} | price: ${product.price ?? 0} | stock: ${product.stock ?? 0} | rating: ${product.averageRating ?? 0} | reviews: ${product.totalReviews ?? 0} | salesCount: ${product.salesCount ?? 0}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );
}
