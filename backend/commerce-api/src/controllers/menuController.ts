
import { Request, Response } from "express";
import mongoose from "mongoose";
import Menu from "../models/Menu.js";
import Restaurant from "../models/Restaurant.js";

// Resolve either a MongoDB ID or official dataset ID.
const menuIdFilter = (id: string): Record<string, unknown> => {
  if (mongoose.isValidObjectId(id)) {
    return { _id: id };
  }

  return { datasetId: id };
};

// CREATE MENU ITEM
export const createMenuItem = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      restaurant,
      name,
      description,
      category,
      price,
      image,
      foodType,
      isAvailable,
      isBestseller,
      preparationTime
    } = req.body;

    if (!restaurant || typeof restaurant !== "string") {
      res.status(400).json({
        success: false,
        message: "Restaurant ID is required"
      });
      return;
    }

    const restaurantExists = await Restaurant.findOne({
      ...(
        mongoose.isValidObjectId(restaurant)
          ? { _id: restaurant }
          : { datasetId: restaurant }
      ),
      isActive: true
    });

    if (!restaurantExists) {
      res.status(404).json({
        success: false,
        message: "Restaurant not found or inactive"
      });
      return;
    }

    const menuItem = await Menu.create({
      restaurant: restaurantExists._id,
      name,
      description,
      category,
      price,
      image,
      foodType,
      isAvailable,
      isBestseller,
      preparationTime
    });

    res.status(201).json({
      success: true,
      message: "Menu item created successfully",
      data: menuItem
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to create menu item",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};


// GET MENU ITEMS
export const getMenuItems = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { restaurant, category, foodType, available, search } = req.query;

    const filter: Record<string, unknown> = {};

    // Filter by restaurant
    if (restaurant) {
      const restaurantId = String(restaurant);

      const restaurantDocument = await Restaurant.findOne(
        mongoose.isValidObjectId(restaurantId)
          ? { _id: restaurantId, isActive: true }
          : { datasetId: restaurantId, isActive: true }
      ).select("_id");

      if (!restaurantDocument) {
        res.status(404).json({
          success: false,
          message: "Restaurant not found"
        });
        return;
      }

      filter.restaurant = restaurantDocument._id;
    }

    // Search food name and description
    if (search) {
      const escapedSearch = String(search).replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const searchRegex = new RegExp(escapedSearch, "i");

      filter.$or = [
        { name: searchRegex },
        { description: searchRegex }
      ];
    }

    // Filter by category
    if (category) {
      const escapedCategory = String(category).replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.category = {
        $regex: escapedCategory,
        $options: "i"
      };
    }

    // Filter by food type
    if (foodType) {
      const normalizedFoodType = String(foodType).toUpperCase();

      if (!["VEG", "NON_VEG", "EGG", "VEGAN"].includes(normalizedFoodType)) {
        res.status(400).json({
          success: false,
          message: "Invalid food type"
        });
        return;
      }

      filter.foodType = normalizedFoodType;
    }

    // Filter by availability
    if (available === "true" || available === "false") {
      filter.isAvailable = available === "true";
    }

    const menuItems = await Menu.find(filter)
      .populate("restaurant", "name address.city datasetId")
      .sort({ category: 1, name: 1 });

    res.status(200).json({
      success: true,
      count: menuItems.length,
      data: menuItems
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch menu items",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};


// GET MENU ITEM BY ID
export const getMenuItemById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = String(req.params.id);

    const menuItem = await Menu.findOne(menuIdFilter(id))
      .populate("restaurant", "name address.city datasetId");

    if (!menuItem) {
      res.status(404).json({
        success: false,
        message: "Menu item not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: menuItem
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch menu item",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

// UPDATE MENU ITEM
export const updateMenuItem = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = String(req.params.id);

    const allowedFields = [
      "name",
      "description",
      "category",
      "price",
      "image",
      "foodType",
      "isAvailable",
      "isBestseller",
      "preparationTime"
    ];

    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
      return;
    }

    const menuItem = await Menu.findOneAndUpdate(
      menuIdFilter(id),
      updates,
      {
        new: true,
        runValidators: true
      }
    );

    if (!menuItem) {
      res.status(404).json({
        success: false,
        message: "Menu item not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Menu item updated successfully",
      data: menuItem
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to update menu item",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

// DELETE MENU ITEM (SOFT DELETE)
export const deleteMenuItem = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = String(req.params.id);

    const menuItem = await Menu.findOneAndUpdate(
      menuIdFilter(id),
      { isAvailable: false },
      { new: true }
    );

    if (!menuItem) {
      res.status(404).json({
        success: false,
        message: "Menu item not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Menu item marked as unavailable"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to deactivate menu item",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};
