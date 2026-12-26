
import { Router } from "express";

import {
  addToCart,
  getCart,
  updateCartItem,
  removeFromCart,
  clearCart
} from "../controllers/cartController.js";

import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

// All cart endpoints require JWT authentication.
router.use(authenticate);

// Add an item to cart
router.post("/add", addToCart);

// View authenticated user's carts
router.get("/", getCart);

// Update item quantity
router.put("/update", updateCartItem);

// Remove an item
router.delete("/remove", removeFromCart);

// Clear authenticated user's carts
router.delete("/clear", clearCart);

export default router;
