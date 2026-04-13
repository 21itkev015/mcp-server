import * as z from "zod/v4";

export function registerProductTools(server, db) {
  const productsCollection = db.collection("products");

  server.registerTool(
    "search_products",
    {
      description: "Searches ArihantShop products by name/title/model/category.",
      inputSchema: {
        query: z.string().min(1),
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ query, limit }) => {
      const regex = new RegExp(query, "i");
      const products = await productsCollection
        .find({
          $or: [
            { name: regex },
            { title: regex },
            { model: regex },
            { category: regex },
            { brand: regex },
            { brandName: regex },
            { modelName: regex },
          ],
        })
        .project({
          name: 1,
          title: 1,
          modelName: 1,
          brandName: 1,
          category: 1,
          price: 1,
          stock: 1,
          isActive: 1,
          isFeatured: 1,
        })
        .limit(limit)
        .toArray();

      if (!products.length) {
        return {
          content: [{ type: "text", text: "No products found." }],
        };
      }

      const lines = products.map((product, index) => {
        const label = product.name || product.title || product.model || "Unnamed";
        const category = product.category || "n/a";
        const brand = Array.isArray(product.brandName) ? product.brandName.join(", ") : product.brandName || "n/a";
        const model = Array.isArray(product.modelName) ? product.modelName.join(", ") : product.modelName || "n/a";
        const price = product.price ?? "n/a";
        const stock = product.stock ?? "n/a";
        const active = product.isActive === false ? "inactive" : "active";
        const featured = product.isFeatured ? "featured" : "standard";
        return `${index + 1}. ${label} | category: ${category} | brand: ${brand} | model: ${model} | price: ${price} | stock: ${stock} | ${active} | ${featured}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );

  server.registerTool(
    "low_stock_products",
    {
      description: "Lists active products that are at or below the requested stock threshold.",
      inputSchema: {
        threshold: z.number().int().min(0).max(1000).default(10),
        limit: z.number().int().min(1).max(50).default(15),
      },
    },
    async ({ threshold, limit }) => {
      const products = await productsCollection
        .find({ isActive: true, stock: { $lte: threshold } })
        .project({ name: 1, category: 1, brandName: 1, stock: 1, lowStockThreshold: 1, price: 1 })
        .sort({ stock: 1, updatedAt: -1 })
        .limit(limit)
        .toArray();

      if (!products.length) {
        return {
          content: [{ type: "text", text: `No active products found at or below stock threshold ${threshold}.` }],
        };
      }

      const lines = products.map((product, index) => {
        const brand = Array.isArray(product.brandName) ? product.brandName.join(", ") : product.brandName || "n/a";
        return `${index + 1}. ${product.name} | category: ${product.category || "n/a"} | brand: ${brand} | stock: ${product.stock ?? 0} | threshold: ${product.lowStockThreshold ?? threshold} | price: ${product.price ?? "n/a"}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );

  server.registerTool(
    "top_selling_products",
    {
      description: "Lists the highest-selling ArihantShop products by sales count.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const products = await productsCollection
        .find({})
        .project({ name: 1, category: 1, brandName: 1, price: 1, stock: 1, salesCount: 1, isFeatured: 1 })
        .sort({ salesCount: -1, updatedAt: -1 })
        .limit(limit)
        .toArray();

      if (!products.length) {
        return {
          content: [{ type: "text", text: "No products found for sales ranking." }],
        };
      }

      const lines = products.map((product, index) => {
        const brand = Array.isArray(product.brandName) ? product.brandName.join(", ") : product.brandName || "n/a";
        const label = product.name || "Unnamed";
        return `${index + 1}. ${label} | category: ${product.category || "n/a"} | brand: ${brand} | salesCount: ${product.salesCount ?? 0} | stock: ${product.stock ?? 0} | price: ${product.price ?? "n/a"} | ${product.isFeatured ? "featured" : "standard"}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );
}
