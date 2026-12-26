
import { Request, Response } from "express";
import {
  listMCPTools,
  callMCPTool,
} from "../services/mcpClient.js";

// Only these tools can be accessed through the customer-facing API.
const PUBLIC_MCP_TOOLS = new Set([
  "health_check",
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "update_cart",
  "remove_from_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
]);


export async function getMCPTools(req: Request, res: Response) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
      return;
    }

    const result = await listMCPTools(token);

    const publicTools = result.tools.filter((tool) =>
      PUBLIC_MCP_TOOLS.has(tool.name)
    );

    res.status(200).json({
      success: true,
      message: "MCP tools retrieved successfully.",
      tools: publicTools,
    });
  } catch (error) {
    console.error("MCP tool discovery failed:", error);

    res.status(503).json({
      success: false,
      message: "Unable to connect to TwiggyGenie MCP server.",
    });
  }
}

export async function executeMCPTool(req: Request, res: Response) {
  try {
    const { toolName, arguments: toolArguments } = req.body;

    if (!toolName || typeof toolName !== "string") {
      res.status(400).json({
        success: false,
        message: "A valid toolName is required.",
      });
      return;
    }

    // Enforce the allowlist on the server, not just in the frontend.
    if (!PUBLIC_MCP_TOOLS.has(toolName)) {
      res.status(403).json({
        success: false,
        message: "This MCP tool is not available through the customer API.",
      });
      return;
    }

    if (
      toolArguments !== undefined &&
      (typeof toolArguments !== "object" ||
        toolArguments === null ||
        Array.isArray(toolArguments))
    ) {
      res.status(400).json({
        success: false,
        message: "Tool arguments must be a JSON object.",
      });
      return;
    }

    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");

if (!token) {
  res.status(401).json({
    success: false,
    message: "Authentication token is required.",
  });
  return;
}

const result = await callMCPTool(
  token,
  toolName,
  toolArguments || {}
);

    res.status(200).json({
      success: !result.isError,
      result,
    });
  } catch (error) {
    console.error("MCP tool execution failed:", error);

    res.status(500).json({
      success: false,
      message: "MCP tool execution failed.",
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
