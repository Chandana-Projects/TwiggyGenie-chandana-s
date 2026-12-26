
import { Router } from "express";

import {
  getMCPTools,
  executeMCPTool,
} from "../controllers/mcpController.js";

import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

// All MCP customer operations require JWT authentication.
router.use(authenticate);

// GET /api/mcp/tools
router.get("/tools", getMCPTools);

// POST /api/mcp/execute
router.post("/execute", executeMCPTool);

export default router;
