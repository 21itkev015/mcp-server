import * as z from "zod/v4";

export function registerCouponTools(server, db) {
  const couponsCollection = db.collection("coupons");

  server.registerTool(
    "coupon_status",
    {
      description: "Shows active and expiring ArihantShop coupons.",
      inputSchema: {
        limit: z.number().int().min(1).max(25).default(10),
      },
    },
    async ({ limit }) => {
      const now = new Date();
      const soon = new Date();
      soon.setDate(soon.getDate() + 14);

      const coupons = await couponsCollection
        .find({})
        .project({ code: 1, description: 1, discountType: 1, discountValue: 1, maxDiscount: 1, minOrderAmount: 1, maxUsage: 1, usedCount: 1, validUntil: 1, isActive: 1 })
        .sort({ isActive: -1, validUntil: 1, usedCount: -1 })
        .limit(limit)
        .toArray();

      if (!coupons.length) {
        return {
          content: [{ type: "text", text: "No coupons found." }],
        };
      }

      const lines = coupons.map((coupon, index) => {
        const validUntil = coupon.validUntil ? new Date(coupon.validUntil).toISOString().slice(0, 10) : "n/a";
        const status = coupon.isActive && coupon.validUntil && new Date(coupon.validUntil) >= now ? "active" : "inactive";
        const expiringSoon = coupon.validUntil && new Date(coupon.validUntil) <= soon ? "expiring-soon" : "stable";
        return `${index + 1}. ${coupon.code} | ${status} | ${expiringSoon} | ${coupon.discountType}: ${coupon.discountValue} | minOrder: ${coupon.minOrderAmount ?? 0} | used: ${coupon.usedCount ?? 0}/${coupon.maxUsage ?? "unlimited"} | validUntil: ${validUntil}`;
      });

      return {
        content: [{ type: "text", text: lines.join("\n") }],
      };
    }
  );
}
