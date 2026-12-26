
import { Router } from "express";

import {
  createMenuItem,
  getMenuItems,
  getMenuItemById,
  updateMenuItem,
  deleteMenuItem
} from "../controllers/menuController.js";

const router = Router();

// GET /api/menu
router.get("/", getMenuItems);

// GET /api/menu/:id
router.get("/:id", getMenuItemById);

// POST /api/menu
router.post("/", createMenuItem);

// PUT /api/menu/:id
router.put("/:id", updateMenuItem);

// DELETE /api/menu/:id
router.delete("/:id", deleteMenuItem);

export default router;
