
import { Router } from "express";

import {
  previewOrder,
  placeOrder,
  getUserOrders,
  getOrderById,
  cancelOrder
} from "../controllers/orderController.js";

import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

// All customer order routes require authentication
router.use(authenticate);

// Preview cart and generate confirmation ID
router.post("/preview", previewOrder);

// Place order only with a valid confirmation ID
router.post("/place", placeOrder);

// Get authenticated customer's orders
router.get("/user", getUserOrders);

// Get individual order details
router.get("/:orderId", getOrderById);

// Cancel authenticated customer's order
router.patch("/:orderId/cancel", cancelOrder);

export default router;
