
import { Request, Response } from "express";
import mongoose from "mongoose";

import Order, { OrderStatus } from "../models/Order.js";
import Cart from "../models/Cart.js";
import Menu from "../models/Menu.js";
import Restaurant from "../models/Restaurant.js";
import User from "../models/User.js";
import OrderConfirmation from "../models/OrderConfirmation.js";

// Generate a unique order number
const generateOrderNumber = (): string => {
  return `TWG-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
};

// Get the authenticated user
const getAuthenticatedUser = async (req: Request) => {
  if (!req.user?.userId) {
    return null;
  }

  return User.findById(req.user.userId);
};

// Validate diet and allergens
const validateFood = (
  foodType: string,
  jainFriendly: boolean,
  dishAllergens: string[],
  diet: string,
  userAllergens: string[]
): string | null => {
  const type = foodType.toUpperCase();

  const blockedAllergen = dishAllergens.find((allergen) =>
    userAllergens.some(
      (userAllergen) =>
        userAllergen.trim().toLowerCase() === allergen.trim().toLowerCase()
    )
  );

  if (blockedAllergen) {
    return `This dish contains your allergen: ${blockedAllergen}`;
  }

  if (diet === "veg" && !["VEG", "VEGAN"].includes(type)) {
    return "This dish does not meet your vegetarian diet";
  }

  if (diet === "jain") {
    if (!["VEG", "VEGAN"].includes(type)) {
      return "This dish does not meet your Jain diet";
    }

    if (!jainFriendly) {
      return "This dish is not marked as Jain-friendly";
    }
  }

  if (diet === "eggetarian" && !["VEG", "VEGAN", "EGG"].includes(type)) {
    return "This dish does not meet your eggetarian diet";
  }

  return null;
};

// Verify cart items and calculate current bill
const verifyCart = async (
  cart: any,
  user: any
): Promise<{
  error?: string;
  restaurant?: any;
  verifiedItems?: any[];
  subtotal?: number;
  deliveryFee?: number;
  tax?: number;
  discount?: number;
  totalAmount?: number;
}> => {
  const restaurant = await Restaurant.findOne({
    _id: cart.restaurant,
    isActive: true,
    isOpen: true
  });

  if (!restaurant) {
    return { error: "Restaurant is currently unavailable" };
  }

  const verifiedItems = [];

  for (const cartItem of cart.items) {
    const menuItem = await Menu.findOne({
      _id: cartItem.menuItem,
      restaurant: cart.restaurant,
      isAvailable: true
    });

    if (!menuItem) {
      return {
        error: `${cartItem.name} is unavailable. Please update your cart.`
      };
    }

    const restrictionError = validateFood(
      menuItem.foodType,
      menuItem.jainFriendly,
      menuItem.allergens || [],
      user.diet,
      user.allergens || []
    );

    if (restrictionError) {
      return {
        error: `${menuItem.name}: ${restrictionError}`
      };
    }

    verifiedItems.push({
      menuItem: menuItem._id,
      name: menuItem.name,
      price: menuItem.price,
      quantity: cartItem.quantity,
      image: menuItem.image,
      foodType: menuItem.foodType
    });
  }

  const subtotal = verifiedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const deliveryFee = restaurant.deliveryFee;
  const tax = Math.round(subtotal * 0.05 * 100) / 100;
  const discount = 0;
  const totalAmount = subtotal + deliveryFee + tax - discount;

  return {
    restaurant,
    verifiedItems,
    subtotal,
    deliveryFee,
    tax,
    discount,
    totalAmount
  };
};

// 1. Preview order and generate confirmation ID
export const previewOrder = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const { restaurantId } = req.body;

    if (restaurantId && !mongoose.isValidObjectId(restaurantId)) {
      res.status(400).json({
        success: false,
        message: "Invalid restaurantId"
      });
      return;
    }

    const cart = await Cart.findOne({
      userId: user._id.toString(),
      ...(restaurantId ? { restaurant: restaurantId } : {})
    });

    if (!cart || cart.items.length === 0) {
      res.status(400).json({
        success: false,
        message: "Your cart is empty"
      });
      return;
    }

    const result = await verifyCart(cart, user);

    if (result.error) {
      res.status(400).json({
        success: false,
        message: result.error
      });
      return;
    }

    // Invalidate older unused confirmations for this user's cart
    await OrderConfirmation.updateMany(
  {
    userId: user._id.toString(),
    restaurantId: cart.restaurant,
    used: false
  },
  {
    $set: { used: true }
  }
);

    const cartUpdatedAt = cart.updatedAt || new Date();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const confirmation = await OrderConfirmation.create({
      userId: user._id.toString(),
      restaurantId: cart.restaurant,
      cartId: cart._id,
      cartUpdatedAt,
      expiresAt,
      used: false
    });

    res.status(200).json({
      success: true,
      message: "Order preview created. Customer confirmation is required.",
      data: {
        confirmationId: confirmation.confirmationId,
        expiresAt: confirmation.expiresAt,
        restaurant: result.restaurant.name,
        items: result.verifiedItems,
        subtotal: result.subtotal,
        deliveryFee: result.deliveryFee,
        tax: result.tax,
        discount: result.discount,
        totalAmount: result.totalAmount,
        currency: "INR"
      }
    });
  } catch (error) {
    console.error("Preview order error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to preview order"
    });
  }
};

// 2. Place order using a valid confirmation ID
export const placeOrder = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const { confirmationId, deliveryAddress, paymentMethod } = req.body;

    if (
      typeof confirmationId !== "string" ||
      !confirmationId.trim()
    ) {
      res.status(400).json({
        success: false,
        message: "A valid confirmationId from previewOrder is required"
      });
      return;
    }

    if (!["COD", "ONLINE"].includes(paymentMethod)) {
      res.status(400).json({
        success: false,
        message: "Payment method must be COD or ONLINE"
      });
      return;
    }

    // Get the confirmation belonging to this authenticated user
    const confirmation = await OrderConfirmation.findOne({
      confirmationId: confirmationId.trim(),
      userId: user._id.toString(),
      used: false,
      expiresAt: { $gt: new Date() }
    });

    if (!confirmation) {
      res.status(400).json({
        success: false,
        message: "Invalid, expired, or already-used confirmation ID. Preview your order again."
      });
      return;
    }

    // Find the exact cart used during preview
    const cart = await Cart.findOne({
      _id: confirmation.cartId,
      userId: user._id.toString(),
      restaurant: confirmation.restaurantId
    });

    if (!cart || cart.items.length === 0) {
      res.status(400).json({
        success: false,
        message: "Your cart has changed or is empty. Preview your order again."
      });
      return;
    }

    // Reject if cart changed after preview
    const currentCartUpdatedAt = cart.updatedAt || new Date();

    if (
      currentCartUpdatedAt.getTime() !==
      confirmation.cartUpdatedAt.getTime()
    ) {
      res.status(400).json({
        success: false,
        message: "Your cart changed after preview. Please preview your order again."
      });
      return;
    }

    // Recheck restaurant, menu availability, diet and allergens
    const result = await verifyCart(cart, user);

    if (result.error) {
      res.status(400).json({
        success: false,
        message: result.error
      });
      return;
    }

    // Use saved address if a delivery address was not supplied
    const address = deliveryAddress || user.deliveryAddress;

    const requiredAddressFields = [
      "fullName",
      "phone",
      "street",
      "area",
      "city",
      "state",
      "pincode"
    ];

    if (!address || typeof address !== "object") {
      res.status(400).json({
        success: false,
        message: "Delivery address is required"
      });
      return;
    }

    for (const field of requiredAddressFields) {
      if (
        typeof address[field] !== "string" ||
        !address[field].trim()
      ) {
        res.status(400).json({
          success: false,
          message: `${field} is required in delivery address`
        });
        return;
      }
    }

    // Atomically consume the confirmation to prevent reuse
    const consumedConfirmation =
      await OrderConfirmation.findOneAndUpdate(
        {
          _id: confirmation._id,
          userId: user._id.toString(),
          used: false,
          expiresAt: { $gt: new Date() }
        },
        {
          $set: { used: true }
        },
        { new: true }
      );

    if (!consumedConfirmation) {
      res.status(400).json({
        success: false,
        message: "Confirmation has already been used or has expired"
      });
      return;
    }

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      userId: user._id.toString(),
      restaurant: result.restaurant!._id,
      items: result.verifiedItems,
      deliveryAddress: address,
      paymentMethod,
      paymentStatus: "PENDING",
      orderStatus: "PLACED",
      subtotal: result.subtotal,
      deliveryFee: result.deliveryFee,
      tax: result.tax,
      discount: result.discount,
      totalAmount: result.totalAmount,
      estimatedDeliveryTime: result.restaurant!.deliveryTime,
      placedAt: new Date()
    });

    // Delete only the authenticated user's selected cart
    await Cart.deleteOne({
      _id: cart._id,
      userId: user._id.toString()
    });

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: order
    });
  } catch (error) {
    console.error("Place order error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to place order"
    });
  }
};

// 3. Get all orders belonging to the authenticated customer
export const getUserOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    const orders = await Order.find({
      userId: user._id.toString()
    })
      .populate("restaurant", "name address.city")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    console.error("Get user orders error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve orders"
    });
  }
};

// 4. Get individual order details
export const getOrderById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);
    const { orderId } = req.params;

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }

    if (!orderId) {
      res.status(400).json({
        success: false,
        message: "Order ID is required"
      });
      return;
    }

    const identityFilter = mongoose.isValidObjectId(orderId)
      ? { _id: orderId }
      : { orderNumber: orderId };

    const order = await Order.findOne({
      ...identityFilter,
      userId: user._id.toString()
    }).populate("restaurant", "name address.city phone");

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found"
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error("Get order details error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve order details"
    });
  }
};

// 5. Update order status
// Keep this for trusted internal/admin use only.
// Do not expose it as a public customer route.
export const updateOrderStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    if (!orderId || typeof status !== "string") {
      res.status(400).json({
        success: false,
        message: "Valid orderId and status are required"
      });
      return;
    }

    const validStatuses: OrderStatus[] = [
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
      "DELIVERED"
    ];

    if (!validStatuses.includes(status as OrderStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid order status"
      });
      return;
    }

    const identityFilter = mongoose.isValidObjectId(orderId)
      ? { _id: orderId }
      : { orderNumber: orderId };

    const order = await Order.findOne(identityFilter);

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found"
      });
      return;
    }

    const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
      PLACED: ["ACCEPTED", "CANCELLED"],
      ACCEPTED: ["PREPARING", "CANCELLED"],
      PREPARING: ["OUT_FOR_DELIVERY"],
      OUT_FOR_DELIVERY: ["DELIVERED"],
      DELIVERED: [],
      CANCELLED: []
    };

    const nextStatus = status as OrderStatus;

    if (!allowedTransitions[order.orderStatus].includes(nextStatus)) {
      res.status(400).json({
        success: false,
        message: `Cannot change order status from ${order.orderStatus} to ${nextStatus}`
      });
      return;
    }

    order.orderStatus = nextStatus;

    if (nextStatus === "DELIVERED") {
      order.deliveredAt = new Date();
    }

    await order.save();

    res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: order
    });
  } catch (error) {
    console.error("Update order status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update order status"
    });
  }
};

// 6. Cancel an order belonging to the authenticated customer
export const cancelOrder = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const user = await getAuthenticatedUser(req);
    const { orderId } = req.params;
    const { reason } = req.body;

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Authentication required"
      });
      return;
    }
const identityFilter = mongoose.isValidObjectId(orderId)
  ? { _id: orderId }
  : { orderNumber: orderId };

const order = await Order.findOne({
  ...identityFilter,
  userId: user._id.toString()
});

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found"
      });
      return;
    }

    if (!["PLACED", "ACCEPTED"].includes(order.orderStatus)) {
      res.status(400).json({
        success: false,
        message: "This order can no longer be cancelled"
      });
      return;
    }

    order.orderStatus = "CANCELLED";
    order.cancelledAt = new Date();
    order.cancellationReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim()
        : "Cancelled by customer";

    if (order.paymentStatus === "PAID") {
      order.paymentStatus = "REFUNDED";
    }

    await order.save();

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: order
    });
  } catch (error) {
    console.error("Cancel order error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to cancel order"
    });
  }
};
