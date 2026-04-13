FROM ghcr.io/astral-sh/uv:python3.11-bookworm-slim

WORKDIR /app

COPY pyproject.toml uv.lock ./
COPY fastmcp_app ./fastmcp_app

RUN uv sync --frozen

# Copy docs/examples last (optional, not required for runtime)
COPY FASTMCP_MIGRATION.md .
COPY .env.fastmcp.example .

ENV MCP_PORT=3000
EXPOSE 3000

CMD ["uv", "run", "python", "-m", "fastmcp_app.main"]
