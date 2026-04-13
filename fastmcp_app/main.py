import asyncio
from datetime import datetime, timedelta
from typing import Any

from fastmcp import FastMCP
from pymongo import MongoClient

from fastmcp_app.formatters import as_date_text, join_brand, safe_number
from fastmcp_app.settings import load_settings


settings = load_settings()
mongo_client = MongoClient(settings.mongo_uri)
database = mongo_client.get_default_database()

mcp = FastMCP(name="arihantshop-fastmcp", version="1.0.0")


def _regex_query(query: str) -> dict[str, Any]:
    return {"$regex": query, "$options": "i"}


def _text(lines: list[str]) -> str:
    return "\n".join(lines)


async def _run_blocking(func, *args, **kwargs):
    # Keep the FastMCP event loop responsive while Mongo work runs in threads.
    return await asyncio.to_thread(func, *args, **kwargs)


async def _find_list(
    collection: str,
    query: dict[str, Any],
    projection: dict[str, Any],
    limit: int,
    sort: list[tuple[str, int]] | None = None,
) -> list[dict[str, Any]]:
    def _work() -> list[dict[str, Any]]:
        cursor = database[collection].find(query, projection)
        if sort:
            cursor = cursor.sort(sort)
        return list(cursor.limit(limit))

    return await _run_blocking(_work)


async def _aggregate_list(collection: str, pipeline: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return await _run_blocking(lambda: list(database[collection].aggregate(pipeline)))


async def _count_documents(collection: str, query: dict[str, Any]) -> int:
    return await _run_blocking(database[collection].count_documents, query)


@mcp.tool()
async def db_health() -> str:
    await _run_blocking(database.command, {"ping": 1})
    return f"MongoDB connected. Database: {database.name}"


@mcp.tool()
async def service_info() -> str:
    return _text(
        [
            "service: ArihantShop FastMCP",
            f"database: {database.name}",
            "mode: streamable-http",
            f"auth_required: {'yes' if settings.auth_required else 'no'}",
            "collections: brands, products, orders, reviews, coupons, wishlists, users, chatbotusages, productanalytics",
        ]
    )


@mcp.tool()
async def search_instructions() -> str:
    return _text(
        [
            "Use search_products for catalog lookup.",
            "Use low_stock_products for inventory checks.",
            "Use top_selling_products for merchandising decisions.",
            "Use order_summary and recent_orders for operations review.",
            "Use brand_summary for catalog coverage.",
            "Use category_summary and product_insights for catalog analytics.",
            "Use review_summary for review health.",
            "Use coupon_status for promo monitoring.",
            "Use wishlist_trends for intent signals.",
            "Use user_summary, chatbot_usage_summary, and product_analytics_summary for operations analytics.",
        ]
    )


@mcp.tool()
async def search_products(query: str, limit: int = 10) -> str:
    products = await _find_list(
        "products",
        {
            "$or": [
                {"name": _regex_query(query)},
                {"title": _regex_query(query)},
                {"model": _regex_query(query)},
                {"category": _regex_query(query)},
                {"brand": _regex_query(query)},
                {"brandName": _regex_query(query)},
                {"modelName": _regex_query(query)},
            ]
        },
        {
            "name": 1,
            "title": 1,
            "modelName": 1,
            "brandName": 1,
            "category": 1,
            "price": 1,
            "stock": 1,
            "isActive": 1,
            "isFeatured": 1,
        },
        max(1, min(limit, 25)),
    )
    if not products:
        return "No products found."

    lines = []
    for i, p in enumerate(products, 1):
        label = p.get("name") or p.get("title") or p.get("model") or "Unnamed"
        active = "inactive" if p.get("isActive") is False else "active"
        featured = "featured" if p.get("isFeatured") else "standard"
        lines.append(
            f"{i}. {label} | category: {p.get('category') or 'n/a'} | "
            f"brand: {join_brand(p.get('brandName'))} | model: {join_brand(p.get('modelName'))} | "
            f"price: {p.get('price', 'n/a')} | stock: {p.get('stock', 'n/a')} | {active} | {featured}"
        )
    return _text(lines)


@mcp.tool()
async def low_stock_products(threshold: int = 10, limit: int = 15) -> str:
    products = await _find_list(
        "products",
        {"isActive": True, "stock": {"$lte": max(0, threshold)}},
        {"name": 1, "category": 1, "brandName": 1, "stock": 1, "lowStockThreshold": 1, "price": 1},
        max(1, min(limit, 50)),
        sort=[("stock", 1), ("updatedAt", -1)],
    )
    if not products:
        return f"No active products found at or below stock threshold {threshold}."

    lines = []
    for i, p in enumerate(products, 1):
        lines.append(
            f"{i}. {p.get('name') or 'n/a'} | category: {p.get('category') or 'n/a'} | "
            f"brand: {join_brand(p.get('brandName'))} | stock: {safe_number(p.get('stock'))} | "
            f"threshold: {p.get('lowStockThreshold', threshold)} | price: {p.get('price', 'n/a')}"
        )
    return _text(lines)


@mcp.tool()
async def top_selling_products(limit: int = 10) -> str:
    products = await _find_list(
        "products",
        {},
        {"name": 1, "category": 1, "brandName": 1, "price": 1, "stock": 1, "salesCount": 1, "isFeatured": 1},
        max(1, min(limit, 25)),
        sort=[("salesCount", -1), ("updatedAt", -1)],
    )
    if not products:
        return "No products found for sales ranking."

    lines = []
    for i, p in enumerate(products, 1):
        lines.append(
            f"{i}. {p.get('name') or 'Unnamed'} | category: {p.get('category') or 'n/a'} | "
            f"brand: {join_brand(p.get('brandName'))} | salesCount: {safe_number(p.get('salesCount'))} | "
            f"stock: {safe_number(p.get('stock'))} | price: {p.get('price', 'n/a')} | "
            f"{'featured' if p.get('isFeatured') else 'standard'}"
        )
    return _text(lines)


@mcp.tool()
async def category_summary(limit: int = 10) -> str:
    categories = await _aggregate_list(
        "products",
        [
            {
                "$group": {
                    "_id": "$category",
                    "productCount": {"$sum": 1},
                    "activeCount": {"$sum": {"$cond": [{"$eq": ["$isActive", True]}, 1, 0]}},
                    "featuredCount": {"$sum": {"$cond": [{"$eq": ["$isFeatured", True]}, 1, 0]}},
                    "totalStock": {"$sum": {"$ifNull": ["$stock", 0]}},
                    "averagePrice": {"$avg": "$price"},
                    "totalSalesCount": {"$sum": {"$ifNull": ["$salesCount", 0]}},
                }
            },
            {"$sort": {"productCount": -1, "totalSalesCount": -1, "_id": 1}},
            {"$limit": max(1, min(limit, 25))},
        ],
    )
    if not categories:
        return "No categories found."

    lines = []
    for i, c in enumerate(categories, 1):
        lines.append(
            f"{i}. {c.get('_id') or 'n/a'} | products: {safe_number(c.get('productCount'))} | "
            f"active: {safe_number(c.get('activeCount'))} | featured: {safe_number(c.get('featuredCount'))} | "
            f"stock: {safe_number(c.get('totalStock'))} | avgPrice: {round(c.get('averagePrice') or 0)} | "
            f"salesCount: {safe_number(c.get('totalSalesCount'))}"
        )
    return _text(lines)


@mcp.tool()
async def product_insights(query: str, limit: int = 5) -> str:
    r = _regex_query(query)
    products = await _find_list(
        "products",
        {"$or": [{"name": r}, {"category": r}, {"brandName": r}, {"modelName": r}]},
        {
            "name": 1,
            "category": 1,
            "brandName": 1,
            "modelName": 1,
            "price": 1,
            "stock": 1,
            "averageRating": 1,
            "totalReviews": 1,
            "salesCount": 1,
        },
        max(1, min(limit, 20)),
        sort=[("salesCount", -1), ("averageRating", -1), ("updatedAt", -1)],
    )
    if not products:
        return "No product insights found."

    lines = []
    for i, p in enumerate(products, 1):
        lines.append(
            f"{i}. {p.get('name') or 'n/a'} | category: {p.get('category') or 'n/a'} | "
            f"brand: {join_brand(p.get('brandName'))} | model: {join_brand(p.get('modelName'))} | "
            f"price: {safe_number(p.get('price'))} | stock: {safe_number(p.get('stock'))} | "
            f"rating: {safe_number(p.get('averageRating'))} | reviews: {safe_number(p.get('totalReviews'))} | "
            f"salesCount: {safe_number(p.get('salesCount'))}"
        )
    return _text(lines)


@mcp.tool()
async def order_summary(days: int = 30) -> str:
    since = datetime.utcnow() - timedelta(days=max(1, min(days, 365)))
    summary = await _aggregate_list(
        "orders",
        [
            {"$match": {"createdAt": {"$gte": since}}},
            [
                {
                    "$group": {
                        "_id": None,
                        "totalOrders": {"$sum": 1},
                        "paidOrders": {"$sum": {"$cond": [{"$eq": ["$isPaid", True]}, 1, 0]}},
                        "pendingOrders": {"$sum": {"$cond": [{"$eq": ["$status", "pending"]}, 1, 0]}},
                        "processingOrders": {"$sum": {"$cond": [{"$eq": ["$status", "processing"]}, 1, 0]}},
                        "shippedOrders": {"$sum": {"$cond": [{"$eq": ["$status", "shipped"]}, 1, 0]}},
                        "deliveredOrders": {"$sum": {"$cond": [{"$eq": ["$status", "delivered"]}, 1, 0]}},
                        "cancelledOrders": {"$sum": {"$cond": [{"$eq": ["$status", "cancelled"]}, 1, 0]}},
                        "revenue": {"$sum": {"$cond": [{"$eq": ["$isPaid", True]}, {"$ifNull": ["$totalAmount", 0]}, 0]}},
                    }
                },
            ],
        ],
    )
    if not summary:
        return f"No orders found in the last {days} day(s)."

    s = summary[0]
    return _text(
        [
            f"Order summary for last {days} day(s):",
            f"totalOrders: {safe_number(s.get('totalOrders'))}",
            f"paidOrders: {safe_number(s.get('paidOrders'))}",
            f"pendingOrders: {safe_number(s.get('pendingOrders'))}",
            f"processingOrders: {safe_number(s.get('processingOrders'))}",
            f"shippedOrders: {safe_number(s.get('shippedOrders'))}",
            f"deliveredOrders: {safe_number(s.get('deliveredOrders'))}",
            f"cancelledOrders: {safe_number(s.get('cancelledOrders'))}",
            f"revenue: {safe_number(s.get('revenue'))}",
        ]
    )


@mcp.tool()
async def recent_orders(limit: int = 10) -> str:
    orders = await _find_list(
        "orders",
        {},
        {"createdAt": 1, "status": 1, "isPaid": 1, "totalAmount": 1, "invoiceNumber": 1, "shipping": 1},
        max(1, min(limit, 25)),
        sort=[("createdAt", -1)],
    )
    if not orders:
        return "No orders found."

    lines = []
    for i, o in enumerate(orders, 1):
        lines.append(
            f"{i}. invoice: {o.get('invoiceNumber') or 'n/a'} | status: {o.get('status') or 'n/a'} | "
            f"paid: {'yes' if o.get('isPaid') else 'no'} | amount: {safe_number(o.get('totalAmount'))} | "
            f"shipping: {safe_number(o.get('shipping'))} | createdAt: {as_date_text(o.get('createdAt'))}"
        )
    return _text(lines)


@mcp.tool()
async def brand_summary(limit: int = 10) -> str:
    brands = await _find_list(
        "brands",
        {},
        {"name": 1, "slug": 1, "isActive": 1, "sortOrder": 1},
        max(1, min(limit, 25)),
        sort=[("isActive", -1), ("sortOrder", 1), ("name", 1)],
    )
    if not brands:
        return "No brands found."

    total_products = await _count_documents("products", {})
    lines = ["Brand summary:", f"brandCountShown: {len(brands)}", f"productCount: {total_products}"]
    for i, b in enumerate(brands, 1):
        lines.append(
            f"{i}. {b.get('name') or 'n/a'} | slug: {b.get('slug') or 'n/a'} | "
            f"active: {'yes' if b.get('isActive') else 'no'} | sortOrder: {safe_number(b.get('sortOrder'))}"
        )
    return _text(lines)


@mcp.tool()
async def review_summary(limit: int = 10) -> str:
    summary = await _aggregate_list(
        "reviews",
        [
            {
                "$group": {
                    "_id": None,
                    "reviewCount": {"$sum": 1},
                    "averageRating": {"$avg": "$rating"},
                    "verifiedCount": {"$sum": {"$cond": [{"$eq": ["$isVerifiedPurchase", True]}, 1, 0]}},
                    "pendingCount": {"$sum": {"$cond": [{"$eq": ["$status", "pending"]}, 1, 0]}},
                    "approvedCount": {"$sum": {"$cond": [{"$eq": ["$status", "approved"]}, 1, 0]}},
                    "rejectedCount": {"$sum": {"$cond": [{"$eq": ["$status", "rejected"]}, 1, 0]}},
                    "helpfulVotes": {"$sum": {"$ifNull": ["$helpfulVotes", 0]}},
                }
            }
        ],
    )

    top_products = await _aggregate_list(
        "reviews",
        [
            {
                "$group": {
                    "_id": "$product",
                    "reviewCount": {"$sum": 1},
                    "averageRating": {"$avg": "$rating"},
                    "helpfulVotes": {"$sum": {"$ifNull": ["$helpfulVotes", 0]}},
                }
            },
            {"$sort": {"averageRating": -1, "reviewCount": -1}},
            {"$limit": max(1, min(limit, 25))},
            {"$lookup": {"from": "products", "localField": "_id", "foreignField": "_id", "as": "product"}},
            {"$unwind": {"path": "$product", "preserveNullAndEmptyArrays": True}},
        ],
    )

    if not summary and not top_products:
        return "No reviews found."

    s = summary[0] if summary else {}
    lines = [
        "Review summary:",
        f"reviewCount: {safe_number(s.get('reviewCount'))}",
        f"averageRating: {float(s.get('averageRating') or 0):.2f}",
        f"verifiedCount: {safe_number(s.get('verifiedCount'))}",
        f"pendingCount: {safe_number(s.get('pendingCount'))}",
        f"approvedCount: {safe_number(s.get('approvedCount'))}",
        f"rejectedCount: {safe_number(s.get('rejectedCount'))}",
        f"helpfulVotes: {safe_number(s.get('helpfulVotes'))}",
        "topReviewedProducts:",
    ]
    for i, entry in enumerate(top_products, 1):
        product = entry.get("product") or {}
        lines.append(
            f"{i}. {product.get('name') or 'n/a'} | reviews: {safe_number(entry.get('reviewCount'))} | "
            f"avgRating: {float(entry.get('averageRating') or 0):.2f} | helpfulVotes: {safe_number(entry.get('helpfulVotes'))}"
        )
    return _text(lines)


@mcp.tool()
async def coupon_status(limit: int = 10) -> str:
    now = datetime.utcnow()
    soon = now + timedelta(days=14)
    coupons = await _find_list(
        "coupons",
        {},
        {
            "code": 1,
            "description": 1,
            "discountType": 1,
            "discountValue": 1,
            "maxDiscount": 1,
            "minOrderAmount": 1,
            "maxUsage": 1,
            "usedCount": 1,
            "validUntil": 1,
            "isActive": 1,
        },
        max(1, min(limit, 25)),
        sort=[("isActive", -1), ("validUntil", 1), ("usedCount", -1)],
    )
    if not coupons:
        return "No coupons found."

    lines = []
    for i, c in enumerate(coupons, 1):
        valid_until = c.get("validUntil")
        valid_text = as_date_text(valid_until)[:10] if valid_until else "n/a"
        is_active = bool(c.get("isActive")) and bool(valid_until and valid_until >= now)
        expiring_soon = bool(valid_until and valid_until <= soon)
        lines.append(
            f"{i}. {c.get('code') or 'n/a'} | {'active' if is_active else 'inactive'} | "
            f"{'expiring-soon' if expiring_soon else 'stable'} | {c.get('discountType')}: {safe_number(c.get('discountValue'))} | "
            f"minOrder: {safe_number(c.get('minOrderAmount'))} | used: {safe_number(c.get('usedCount'))}/{c.get('maxUsage') or 'unlimited'} | "
            f"validUntil: {valid_text}"
        )
    return _text(lines)


@mcp.tool()
async def wishlist_trends(limit: int = 10) -> str:
    products = await _aggregate_list(
        "wishlists",
        [
            {"$unwind": "$items"},
            {"$group": {"_id": "$items.product", "wishlistCount": {"$sum": 1}, "recentAdditions": {"$sum": 1}}},
            {"$sort": {"wishlistCount": -1}},
            {"$limit": max(1, min(limit, 25))},
            {"$lookup": {"from": "products", "localField": "_id", "foreignField": "_id", "as": "product"}},
            {"$unwind": {"path": "$product", "preserveNullAndEmptyArrays": True}},
        ],
    )
    if not products:
        return "No wishlist data found."

    lines = []
    for i, entry in enumerate(products, 1):
        p = entry.get("product") or {}
        lines.append(
            f"{i}. {p.get('name') or 'n/a'} | wishlistCount: {safe_number(entry.get('wishlistCount'))} | "
            f"category: {p.get('category') or 'n/a'} | price: {p.get('price', 'n/a')}"
        )
    return _text(lines)


@mcp.tool()
async def user_summary(days: int = 30) -> str:
    since = datetime.utcnow() - timedelta(days=max(1, min(days, 365)))
    summary = await _aggregate_list(
        "users",
        [
            {
                "$group": {
                    "_id": None,
                    "totalUsers": {"$sum": 1},
                    "newUsers": {"$sum": {"$cond": [{"$gte": ["$createdAt", since]}, 1, 0]}},
                    "verifiedUsers": {"$sum": {"$cond": [{"$eq": ["$isEmailVerified", True]}, 1, 0]}},
                    "adminUsers": {"$sum": {"$cond": [{"$eq": ["$isAdmin", True]}, 1, 0]}},
                    "subscribedUsers": {"$sum": {"$cond": [{"$eq": ["$isSubscribed", True]}, 1, 0]}},
                    "googleAuthUsers": {"$sum": {"$cond": [{"$eq": ["$authProvider", "google"]}, 1, 0]}},
                    "recentLogins": {"$sum": {"$cond": [{"$gte": ["$lastLogin", since]}, 1, 0]}},
                }
            }
        ],
    )
    if not summary:
        return "No user data found."

    s = summary[0]
    return _text(
        [
            f"User summary for last {days} day(s):",
            f"totalUsers: {safe_number(s.get('totalUsers'))}",
            f"newUsers: {safe_number(s.get('newUsers'))}",
            f"verifiedUsers: {safe_number(s.get('verifiedUsers'))}",
            f"adminUsers: {safe_number(s.get('adminUsers'))}",
            f"subscribedUsers: {safe_number(s.get('subscribedUsers'))}",
            f"googleAuthUsers: {safe_number(s.get('googleAuthUsers'))}",
            f"recentLogins: {safe_number(s.get('recentLogins'))}",
        ]
    )


@mcp.tool()
async def chatbot_usage_summary(days: int = 30) -> str:
    since = datetime.utcnow() - timedelta(days=max(1, min(days, 365)))

    summary = await _aggregate_list(
        "chatbotusages",
        [
            {"$match": {"createdAt": {"$gte": since}}},
            {
                "$group": {
                    "_id": None,
                    "totalInteractions": {"$sum": 1},
                    "avgResponseTimeMs": {"$avg": "$responseTime"},
                    "authenticatedCount": {"$sum": {"$cond": [{"$eq": ["$isAuthenticated", True]}, 1, 0]}},
                    "anonymousCount": {"$sum": {"$cond": [{"$eq": ["$isAuthenticated", False]}, 1, 0]}},
                    "aiUsedCount": {"$sum": {"$cond": [{"$eq": ["$aiUsed", True]}, 1, 0]}},
                    "errorCount": {"$sum": {"$cond": [{"$ifNull": ["$error", False]}, 1, 0]}},
                }
            },
        ],
    )

    endpoint_breakdown = await _aggregate_list(
        "chatbotusages",
        [
            {"$match": {"createdAt": {"$gte": since}}},
            {"$group": {"_id": "$endpoint", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
        ],
    )

    if not summary:
        return f"No chatbot usage found in last {days} day(s)."

    s = summary[0]
    lines = [
        f"Chatbot usage summary for last {days} day(s):",
        f"totalInteractions: {safe_number(s.get('totalInteractions'))}",
        f"avgResponseTimeMs: {round(float(s.get('avgResponseTimeMs') or 0))}",
        f"authenticatedCount: {safe_number(s.get('authenticatedCount'))}",
        f"anonymousCount: {safe_number(s.get('anonymousCount'))}",
        f"aiUsedCount: {safe_number(s.get('aiUsedCount'))}",
        f"errorCount: {safe_number(s.get('errorCount'))}",
        "endpointBreakdown:",
    ]
    for item in endpoint_breakdown:
        lines.append(f"{item.get('_id')}: {safe_number(item.get('count'))}")
    return _text(lines)


@mcp.tool()
async def product_analytics_summary(days: int = 30, limit: int = 10) -> str:
    since = datetime.utcnow() - timedelta(days=max(1, min(days, 365)))

    summary = await _aggregate_list(
        "productanalytics",
        [
            {"$match": {"date": {"$gte": since}}},
            {
                "$group": {
                    "_id": None,
                    "totalViews": {"$sum": {"$ifNull": ["$views", 0]}},
                    "totalUniqueViews": {"$sum": {"$ifNull": ["$uniqueViews", 0]}},
                    "totalClicks": {"$sum": {"$ifNull": ["$clicks", 0]}},
                    "totalPurchases": {"$sum": {"$ifNull": ["$purchases", 0]}},
                    "totalRevenue": {"$sum": {"$ifNull": ["$revenue", 0]}},
                }
            },
        ],
    )

    top_products = await _aggregate_list(
        "productanalytics",
        [
            {"$match": {"date": {"$gte": since}}},
            {
                "$group": {
                    "_id": "$product",
                    "views": {"$sum": {"$ifNull": ["$views", 0]}},
                    "purchases": {"$sum": {"$ifNull": ["$purchases", 0]}},
                    "revenue": {"$sum": {"$ifNull": ["$revenue", 0]}},
                }
            },
            {"$sort": {"revenue": -1, "views": -1}},
            {"$limit": max(1, min(limit, 20))},
            {"$lookup": {"from": "products", "localField": "_id", "foreignField": "_id", "as": "product"}},
            {"$unwind": {"path": "$product", "preserveNullAndEmptyArrays": True}},
        ],
    )

    if not summary:
        return f"No product analytics found in last {days} day(s)."

    s = summary[0]
    total_views = float(s.get("totalViews") or 0)
    total_purchases = float(s.get("totalPurchases") or 0)
    conversion_rate = (total_purchases / total_views * 100) if total_views > 0 else 0.0

    lines = [
        f"Product analytics summary for last {days} day(s):",
        f"totalViews: {safe_number(s.get('totalViews'))}",
        f"totalUniqueViews: {safe_number(s.get('totalUniqueViews'))}",
        f"totalClicks: {safe_number(s.get('totalClicks'))}",
        f"totalPurchases: {safe_number(s.get('totalPurchases'))}",
        f"totalRevenue: {safe_number(s.get('totalRevenue'))}",
        f"conversionRatePercent: {conversion_rate:.2f}",
        "topProducts:",
    ]
    for i, item in enumerate(top_products, 1):
        product = item.get("product") or {}
        lines.append(
            f"{i}. {product.get('name') or 'n/a'} | views: {safe_number(item.get('views'))} | "
            f"purchases: {safe_number(item.get('purchases'))} | revenue: {safe_number(item.get('revenue'))}"
        )
    return _text(lines)


@mcp.tool()
async def collection_overview() -> str:
    collections = [
        "brands",
        "products",
        "orders",
        "reviews",
        "coupons",
        "wishlists",
        "users",
        "chatbotusages",
        "productanalytics",
    ]
    lines = ["Collection overview:"]
    for name in collections:
        count = await _count_documents(name, {})
        lines.append(f"{name}: {count}")
    return _text(lines)


@mcp.tool()
async def mcp_capabilities() -> str:
    return _text(
        [
            "transport: streamable-http",
            "execution: async tool handlers",
            "db_io: thread-offloaded via asyncio.to_thread",
            "new_tools: collection_overview, mcp_capabilities",
            "recommended_next: switch to Motor for native async Mongo",
        ]
    )


if __name__ == "__main__":
    mcp.run(transport="streamable-http", host="0.0.0.0", port=settings.mcp_port)
