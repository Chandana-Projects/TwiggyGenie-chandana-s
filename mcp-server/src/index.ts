
import express, { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { z } from "zod";

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT || 3001);
const API_BASE_URL =
  process.env.COMMERCE_API_URL || "http://localhost:5000";

type SessionEntry = {
  transport: StreamableHTTPServerTransport;
  token: string;
};

const sessions = new Map<string, SessionEntry>();

type AuthenticatedRequest = Request & {
  auth?: AuthInfo;
};

// Validate the bearer token using the Commerce API.
async function authenticateMcp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        error: "Bearer token required"
      });
      return;
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      res.status(401).json({ error: "Invalid bearer token" });
      return;
    }

    const response = await fetch(`${API_BASE_URL}/api/profile`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      res.status(401).json({
        error: "Invalid or expired authentication token"
      });
      return;
    }

    (req as AuthenticatedRequest).auth = {
      token,
      clientId: "twiggy-genie-client",
      scopes: []
    };

    next();
  } catch (error) {
    console.error("MCP authentication error:", error);
    res.status(503).json({
      error: "Authentication service unavailable"
    });
  }
}

// All tool calls forward the authenticated user's token.
async function commerceRequest(
  path: string,
  token: string,
  method = "GET",
  body?: unknown
): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {})
  });

  const responseText = await response.text();

  let data: any;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { message: responseText };
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || `Commerce API error: ${response.status}`
    );
  }

  return data;
}

function toolResponse(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2)
      }
    ]
  };
}

function toolError(error: unknown) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred"
      }
    ]
  };
}

function getToken(extra: { authInfo?: AuthInfo }): string {
  const token = extra.authInfo?.token;

  if (!token) {
    throw new Error("Authentication required");
  }

  return token;
}

// Create all eight required MCP tools.
function createTwiggyMcpServer() {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0"
  });

  // 1. SEARCH RESTAURANTS
  server.registerTool(
    "search_restaurants",
    {
      description:
        "Search restaurants by name, cuisine and city. Use the results to find suitable restaurants.",
      inputSchema: {
        search: z.string().optional(),
        cuisine: z.string().optional(),
        city: z.string().optional()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);
        const params = new URLSearchParams();

        if (args.search) params.set("search", args.search);
        if (args.cuisine) params.set("cuisine", args.cuisine);
        if (args.city) params.set("city", args.city);

        const query = params.toString();
        const data = await commerceRequest(
          `/api/restaurants${query ? `?${query}` : ""}`,
          token
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 2. GET MENU
  server.registerTool(
    "get_menu",
    {
      description:
        "Get restaurant menu items. Search by restaurant, dish name, category or food type.",
      inputSchema: {
        restaurantId: z.string().optional(),
        search: z.string().optional(),
        category: z.string().optional(),
        foodType: z.string().optional()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);
        const params = new URLSearchParams();

        if (args.restaurantId) {
          params.set("restaurant", args.restaurantId);
        }
        if (args.search) params.set("search", args.search);
        if (args.category) params.set("category", args.category);
        if (args.foodType) params.set("foodType", args.foodType);

        const query = params.toString();

        const data = await commerceRequest(
          `/api/menu${query ? `?${query}` : ""}`,
          token
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 3. ADD TO CART
  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add an available menu item to the authenticated customer's cart. Diet and allergen restrictions are enforced by the Commerce API.",
      inputSchema: {
        menuItemId: z.string(),
        quantity: z.number().int().min(1).max(99).optional()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);

        const data = await commerceRequest(
          "/api/cart/add",
          token,
          "POST",
          {
            menuItemId: args.menuItemId,
            quantity: args.quantity ?? 1
          }
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 4. VIEW CART
  server.registerTool(
    "view_cart",
    {
      description:
        "View all shopping carts belonging to the authenticated customer."
    },
    async (extra) => {
  try {
    const token = getToken(extra);
    const data = await commerceRequest("/api/cart/", token);

    return toolResponse(data);
  } catch (error) {
    return toolError(error);
  }
}
  );

  // 5. PREVIEW ORDER
  server.registerTool(
    "preview_order",
    {
      description:
        "Preview the authenticated customer's cart, calculate the final bill and generate a confirmation ID. Always do this before placing an order.",
      inputSchema: {
        restaurantId: z.string().optional()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);

        const data = await commerceRequest(
          "/api/orders/preview",
          token,
          "POST",
          {
            ...(args.restaurantId
              ? { restaurantId: args.restaurantId }
              : {})
          }
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 6. PLACE ORDER
  server.registerTool(
    "place_order",
    {
      description:
        "Place an order only after the customer has explicitly confirmed the preview. Requires the valid confirmation ID returned by preview_order.",
      inputSchema: {
        confirmationId: z.string(),
        paymentMethod: z.enum(["COD", "ONLINE"]),
        deliveryAddress: z.object({
          fullName: z.string(),
          phone: z.string(),
          street: z.string(),
          area: z.string(),
          city: z.string(),
          state: z.string(),
          pincode: z.string(),
          landmark: z.string().optional()
        }).optional()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);

        const data = await commerceRequest(
          "/api/orders/place",
          token,
          "POST",
          {
            confirmationId: args.confirmationId,
            paymentMethod: args.paymentMethod,
            ...(args.deliveryAddress
              ? { deliveryAddress: args.deliveryAddress }
              : {})
          }
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 7. TRACK ORDER
  server.registerTool(
    "track_order",
    {
      description:
        "Track an order belonging to the authenticated customer using its MongoDB order ID or order number.",
      inputSchema: {
        orderId: z.string()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);

        const data = await commerceRequest(
          `/api/orders/${encodeURIComponent(args.orderId)}`,
          token
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 8. CANCEL ORDER
  server.registerTool(
    "cancel_order",
    {
      description:
        "Cancel an eligible order belonging to the authenticated customer. Orders already being prepared or dispatched cannot be cancelled.",
      inputSchema: {
        orderId: z.string(),
        reason: z.string().optional()
      }
    },
    async (args, extra) => {
      try {
        const token = getToken(extra);

        const data = await commerceRequest(
          `/api/orders/${encodeURIComponent(args.orderId)}/cancel`,
          token,
          "PATCH",
          {
            reason: args.reason || "Cancelled by customer"
          }
        );

        return toolResponse(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  return server;
}

// Create an independent MCP server for each client session.
async function createSession(token: string) {
  const server = createTwiggyMcpServer();

  let transport!: StreamableHTTPServerTransport;

  transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),

    onsessioninitialized: (sessionId) => {
      sessions.set(sessionId, {
        transport,
        token
      });

      console.log(`MCP session initialized: ${sessionId}`);
    },

    onsessionclosed: (sessionId) => {
      sessions.delete(sessionId);
      console.log(`MCP session closed: ${sessionId}`);
    }
  });

  await server.connect(transport);

  return transport;
}

// Health endpoint.
app.get("/health", (_req, res) => {
  res.json({
    success: true,
    service: "Twiggy Genie MCP Server",
    transport: "Streamable HTTP",
    endpoint: "/mcp"
  });
});

// Remote MCP endpoint.
app.all(
  "/mcp",
  authenticateMcp,
  async (req: Request, res: Response) => {
    try {
      const auth = (req as AuthenticatedRequest).auth!;
      const token = auth.token;

      const sessionHeader = req.headers["mcp-session-id"];
      const sessionId = Array.isArray(sessionHeader)
        ? sessionHeader[0]
        : sessionHeader;

      let transport: StreamableHTTPServerTransport;

      if (sessionId) {
        const session = sessions.get(sessionId);

        if (!session) {
          res.status(404).json({
            error: "MCP session not found. Initialize a new session."
          });
          return;
        }

        if (session.token !== token) {
          res.status(403).json({
            error: "This MCP session belongs to another user."
          });
          return;
        }

        transport = session.transport;
      } else {
        transport = await createSession(token);
      }

      await transport.handleRequest(
        req,
        res,
        req.body
      );
    } catch (error) {
      console.error("MCP request error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          error: "MCP server request failed"
        });
      }
    }
  }
);

app.listen(PORT, () => {
  console.log(`Twiggy Genie MCP server running on port ${PORT}`);
  console.log(`Streamable HTTP endpoint: http://localhost:${PORT}/mcp`);
});
