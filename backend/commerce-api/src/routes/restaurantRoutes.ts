
import { Router } from "express";

import {
  createRestaurant,
  getRestaurants,
  getRestaurantById,
  updateRestaurant,
  deleteRestaurant
} from "../controllers/restaurantController.js";

const router = Router();

// GET /api/restaurants
router.get("/", getRestaurants);

// GET /api/restaurants/:id
router.get("/:id", getRestaurantById);

// POST /api/restaurants
router.post("/", createRestaurant);

// PUT /api/restaurants/:id
router.put("/:id", updateRestaurant);

// DELETE /api/restaurants/:id
router.delete("/:id", deleteRestaurant);

export default router;
