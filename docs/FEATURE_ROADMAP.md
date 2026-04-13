# Feature Roadmap

## Already added
- MongoDB connectivity check
- Product search
- Low-stock inventory lookup
- Order summary
- Recent orders
- Top-selling products
- Brand summary
- Category summary
- Product insights
- Review summary
- Coupon status
- Wishlist trends
- User summary
- Chatbot usage summary
- Product analytics summary
- Service info and usage hints
- API key auth for `/mcp`

## Good next features
- `brand_product_coverage`: list product counts per brand
- `inactive_products`: find disabled products quickly
- `order_pipeline`: pending, processing, shipped, delivered breakdown with recent samples
- `chatbot_intent_breakdown`: top intents by confidence + action outcomes
- `repeat_customer_summary`: order frequency and customer cohort behavior
- `product_margin_summary`: profitability view if cost fields are available

## Operational features
- Request logging with correlation IDs
- Rate limiting on MCP calls
- Optional cache layer for repeated catalog lookups
- Admin-only tools for order and inventory changes
## Deployment direction
- Prefer Azure App Service (Linux container) for first production deployment.
- Move to Azure Container Apps if you need lighter autoscaling and better container ergonomics.
