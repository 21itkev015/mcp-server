function getBearerToken(authorizationHeader) {
  if (!authorizationHeader) {
    return "";
  }

  const [scheme, token] = authorizationHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer") {
    return "";
  }

  return token || "";
}

export function createMcpAuthMiddleware({ authRequired, apiKeys }) {
  const allowedKeys = new Set(apiKeys.filter(Boolean));

  return function mcpAuthMiddleware(req, res, next) {
    if (!authRequired) {
      return next();
    }

    const xApiKey = req.header("x-api-key") || "";
    const bearerToken = getBearerToken(req.header("authorization"));
    const candidateKey = xApiKey || bearerToken;

    if (candidateKey && allowedKeys.has(candidateKey)) {
      return next();
    }

    return res.status(401).json({
      jsonrpc: "2.0",
      error: {
        code: -32001,
        message: "Unauthorized",
      },
      id: null,
    });
  };
}
