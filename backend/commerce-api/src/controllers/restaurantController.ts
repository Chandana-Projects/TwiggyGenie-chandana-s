
import { Request, Response } from "express";
import mongoose from "mongoose";
import Restaurant from "../models/Restaurant.js";

// Resolve either a MongoDB ID or an official dataset ID.
const restaurantIdFilter = (id: string): Record<string, unknown> => {
  if (mongoose.isValidObjectId(id)) {
    return { _id: id };
  }

  return { datasetId: id };
};

// CREATE RESTAURANT
export const createRestaurant = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const restaurant = await Restaurant.create(req.body);

    res.status(201).json({
      success: true,
      message: "Restaurant created successfully",
      data: restaurant
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to create restaurant",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

// GET ALL RESTAURANTS
export const getRestaurants = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { search, cuisine, city, isOpen } = req.query;

    const filter: Record<string, unknown> = {
      isActive: true
    };

    if (search) {
      filter.$text = { $search: String(search) };
    }

    if (cuisine) {
  const escapedCuisine = String(cuisine).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  filter.cuisines = {
    $in: [new RegExp(`^${escapedCuisine}$`, "i")]
  };
}

    if (city) {
      filter["address.city"] = {
        $regex: String(city),
        $options: "i"
      };
    }

    if (isOpen === "true" || isOpen === "false") {
      filter.isOpen = isOpen === "true";
    }

    const restaurants = await Restaurant.find(filter).sort({
      rating: -1
    });

    res.status(200).json({
      success: true,
      count: restaurants.length,
      data: restaurants
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch restaurants",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

// GET RESTAURANT BY ID
export const getRestaurantById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = String(req.params.id);

    if (!id.trim()) {
      res.status(400).json({
        success: false,
        message: "Restaurant ID is required"
      });
      return;
    }

    const restaurant = await Restaurant.findOne({
      ...restaurantIdFilter(id),
      isActive: true
    });

    if (!restaurant) {
      res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: restaurant
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch restaurant",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

// UPDATE RESTAURANT
export const updateRestaurant = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = String(req.params.id);

    const restaurant = await Restaurant.findOneAndUpdate(
      {
        ...restaurantIdFilter(id),
        isActive: true
      },
      req.body,
      {
        new: true,
        runValidators: true
      }
    );

    if (!restaurant) {
      res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Restaurant updated successfully",
      data: restaurant
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to update restaurant",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};

// SOFT DELETE RESTAURANT
export const deleteRestaurant = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = String(req.params.id);

    const restaurant = await Restaurant.findOneAndUpdate(
      restaurantIdFilter(id),
      { isActive: false },
      { new: true }
    );

    if (!restaurant) {
      res.status(404).json({
        success: false,
        message: "Restaurant not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Restaurant deactivated successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete restaurant",
      error: error instanceof Error ? error.message : "Unknown error"
    });
  }
};
