
import { Request, Response } from "express";
import mongoose from "mongoose";

import Cart from "../models/Cart.js";
import Menu from "../models/Menu.js";
import Restaurant from "../models/Restaurant.js";
import User from "../models/User.js";

// Check whether a dish follows the user's dietary preferences.
const validateFood = (
  foodType: string,
  jainFriendly: boolean,
  dishAllergens: string[],
  diet: string,
  userAllergens: string[]
): string | null => {
  const normalizedType = foodType.toUpperCase();

  const blockedAllergens = dishAllergens.map((item) =>
    item.toLowerCase().trim()
  );

  const userBlockedAllergens = userAllergens.map((item) =>
    item.toLowerCase().trim()
  );

  const matchedAllergen = userBlockedAllergens.find((allergen) =>
    blockedAllergens.includes(allergen)
  );

  if (matchedAllergen) {
    return `This dish contains ${matchedAllergen}, which is in your allergen restrictions.`;
  }

  if (
    diet === "veg" &&
    !["VEG", "VEGAN"].includes(normalizedType)
  ) {
    return "This dish does not match your vegetarian preference.";
  }

  if (
    diet === "jain" &&
    (!["VEG", "VEGAN"].includes(normalizedType) || !jainFriendly)
  ) {
    return "This dish does not meet your Jain dietary preference.";
  }

  if (
    diet === "eggetarian" &&
    !["VEG", "VEGAN", "EGG"].includes(normalizedType)
  ) {
    return "This dish does not match your eggetarian preference.";
  }

  return null;
};

// Get authenticated user
const getAuthenticatedUser = async (req: Request) => {
  if (!req.user?.userId) {
    return null;
  }

  return User.findById(req.user.userId);
};

// ADD ITEM TO CART
export const addToCart = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authenticated user not found."
      });
      return;
    }

    const { menuItemId, quantity = 1 } = req.body;

    if (!mongoose.isValidObjectId(menuItemId)) {
      res.status(400).json({
        success: false,
        message: "Valid menuItemId is required."
      });
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      res.status(400).json({
        success: false,
        message: "Quantity must be between 1 and 99."
      });
      return;
    }

    const menuItem = await Menu.findById(menuItemId);

    if (!menuItem || !menuItem.isAvailable) {
      res.status(404).json({
        success: false,
        message: "Menu item not found or unavailable."
      });
      return;
    }

    const restrictionError = validateFood(
      menuItem.foodType,
      menuItem.jainFriendly,
      menuItem.allergens || [],
      user.diet,
      user.allergens || []
    );

    if (restrictionError) {
      res.status(400).json({
        success: false,
        message: restrictionError
      });
      return;
    }

    const restaurant = await Restaurant.findOne({
      _id: menuItem.restaurant,
      isActive: true,
      isOpen: true
    });

    if (!restaurant) {
      res.status(400).json({
        success: false,
        message: "Restaurant is currently unavailable."
      });
      return;
    }

    const userId = user._id.toString();

    let cart = await Cart.findOne({
      userId,
      restaurant: menuItem.restaurant
    });

    if (!cart) {
      cart = new Cart({
        userId,
        restaurant: menuItem.restaurant,
        items: [],
        subtotal: 0,
        deliveryFee: 0,
        totalAmount: 0
      });
    }

    const existingItem = cart.items.find(
      (item) => item.menuItem.toString() === menuItemId
    );

    if (existingItem) {
      if (existingItem.quantity + quantity > 99) {
        res.status(400).json({
          success: false,
          message: "Maximum quantity per item is 99."
        });
        return;
      }

      existingItem.quantity += quantity;
    } else {
      cart.items.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity,
        image: menuItem.image,
        foodType: menuItem.foodType
      });
    }

    cart.subtotal = cart.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    cart.deliveryFee = restaurant.deliveryFee;
    cart.totalAmount = cart.subtotal + cart.deliveryFee;

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Item added to cart successfully.",
      data: cart
    });
  } catch (error) {
    console.error("Add to cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add item to cart."
    });
  }
};

// VIEW AUTHENTICATED USER'S CART
export const getCart = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authenticated user not found."
      });
      return;
    }

    const cart = await Cart.find({
      userId: user._id.toString()
    }).populate("restaurant", "name address.city deliveryFee");

    res.status(200).json({
      success: true,
      count: cart.length,
      data: cart
    });
  } catch (error) {
    console.error("Get cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve cart."
    });
  }
};

// UPDATE CART ITEM QUANTITY
export const updateCartItem = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authenticated user not found."
      });
      return;
    }

    const { menuItemId, quantity } = req.body;

    if (!mongoose.isValidObjectId(menuItemId)) {
      res.status(400).json({
        success: false,
        message: "Valid menuItemId is required."
      });
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      res.status(400).json({
        success: false,
        message: "Quantity must be between 1 and 99."
      });
      return;
    }

    const userId = user._id.toString();

    const cart = await Cart.findOne({
      userId,
      "items.menuItem": new mongoose.Types.ObjectId(menuItemId)
    });

    if (!cart) {
      res.status(404).json({
        success: false,
        message: "Cart item not found."
      });
      return;
    }

    const item = cart.items.find(
      (entry) => entry.menuItem.toString() === menuItemId
    );

    if (!item) {
      res.status(404).json({
        success: false,
        message: "Item not found in cart."
      });
      return;
    }

    const menuItem = await Menu.findById(menuItemId);

    if (!menuItem || !menuItem.isAvailable) {
      res.status(400).json({
        success: false,
        message: "Menu item is unavailable."
      });
      return;
    }

    const restrictionError = validateFood(
      menuItem.foodType,
      menuItem.jainFriendly,
      menuItem.allergens || [],
      user.diet,
      user.allergens || []
    );

    if (restrictionError) {
      res.status(400).json({
        success: false,
        message: restrictionError
      });
      return;
    }

    item.quantity = quantity;

    cart.subtotal = cart.items.reduce(
      (sum, entry) => sum + entry.price * entry.quantity,
      0
    );

    cart.totalAmount = cart.subtotal + cart.deliveryFee;

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully.",
      data: cart
    });
  } catch (error) {
    console.error("Update cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update cart."
    });
  }
};

// REMOVE ITEM FROM CART
export const removeFromCart = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authenticated user not found."
      });
      return;
    }

    const { menuItemId } = req.body;

    if (!mongoose.isValidObjectId(menuItemId)) {
      res.status(400).json({
        success: false,
        message: "Valid menuItemId is required."
      });
      return;
    }

    const userId = user._id.toString();

    const cart = await Cart.findOne({
      userId,
      "items.menuItem": new mongoose.Types.ObjectId(menuItemId)
    });

    if (!cart) {
      res.status(404).json({
        success: false,
        message: "Cart or item not found."
      });
      return;
    }

    cart.items = cart.items.filter(
      (item) => item.menuItem.toString() !== menuItemId
    );

    cart.subtotal = cart.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    cart.totalAmount = cart.subtotal + cart.deliveryFee;

    await cart.save();

    res.status(200).json({
      success: true,
      message: "Item removed successfully.",
      data: cart
    });
  } catch (error) {
    console.error("Remove cart item error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove cart item."
    });
  }
};

// CLEAR AUTHENTICATED USER'S CARTS
export const clearCart = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authenticated user not found."
      });
      return;
    }

    const userId = user._id.toString();

    const result = await Cart.deleteMany({ userId });

    res.status(200).json({
      success: true,
      message: "User carts cleared successfully.",
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error("Clear cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to clear carts."
    });
  }
};
