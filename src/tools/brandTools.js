import * as z from "zod/v4";

export function registerBrandTools(server, db) {
  const brandsCollection = db.collection("brands");
  const productsCollection = db.collection("products");

  server.registerTool(
    "brand_summary",
    {
      description: "Summarizes ArihantShop brands and product coverage.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const brands = await brandsCollection
        .find({})
        .project({ name: 1, slug: 1, isActive: 1, sortOrder: 1 })
        .sort({ isActive: -1, sortOrder: 1, name: 1 })
        .limit(limit)
        .toArray();

      if (!brands.length) {
        return {
          content: [{ type: "text", text: "No brands found." }],
        };
      }

      const totalProducts = await productsCollection.countDocuments({});
      const lines = brands.map((brand, index) => {
        return `${index + 1}. ${brand.name} | slug: ${brand.slug || "n/a"} | active: ${brand.isActive ? "yes" : "no"} | sortOrder: ${brand.sortOrder ?? 0}`;
      });

      return {
        content: [
          {
            type: "text",
            text: [`Brand summary:`, `brandCountShown: ${brands.length}`, `productCount: ${totalProducts}`, ...lines].join("\n"),
          },
        ],
      };
    }
  );
}
