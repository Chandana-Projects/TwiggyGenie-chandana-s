
import mongoose, { Schema, Document } from "mongoose";

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export interface IOrderItem {
  menuItem: mongoose.Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  foodType: "VEG" | "NON_VEG" | "EGG" | "VEGAN";
}

export interface IOrder extends Document {
  orderNumber: string;
  userId: string;
  restaurant: mongoose.Types.ObjectId;
  items: IOrderItem[];
  deliveryAddress: {
    fullName: string;
    phone: string;
    street: string;
    area: string;
    city: string;
    state: string;
    pincode: string;
    landmark?: string;
  };
  paymentMethod: "COD" | "ONLINE";
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  orderStatus: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  discount: number;
  totalAmount: number;
  estimatedDeliveryTime: number;
  placedAt: Date;
  acceptedAt?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    menuItem: {
      type: Schema.Types.ObjectId,
      ref: "Menu",
      required: true
    },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 99 },
    image: String,
    foodType: {
      type: String,
      enum: ["VEG", "NON_VEG", "EGG", "VEGAN"],
      required: true
    }
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    userId: {
      type: String,
      required: true,
      index: true
    },
    restaurant: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: IOrderItem[]) => items.length > 0,
        message: "An order must contain at least one item"
      }
    },
    deliveryAddress: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      area: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true },
      landmark: { type: String, trim: true }
    },
    paymentMethod: {
      type: String,
      enum: ["COD", "ONLINE"],
      required: true
    },
    paymentStatus: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED", "REFUNDED"],
      default: "PENDING"
    },
    orderStatus: {
      type: String,
      enum: [
        "PLACED",
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "CANCELLED"
      ],
      default: "PLACED"
    },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    estimatedDeliveryTime: { type: Number, required: true, min: 1 },
    placedAt: { type: Date, default: Date.now },
    acceptedAt: Date,
    deliveredAt: Date,
    cancelledAt: Date,
    cancellationReason: String
  },
  {
    timestamps: true,
    versionKey: false
  }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ restaurant: 1, orderStatus: 1 });

const Order = mongoose.model<IOrder>("Order", orderSchema);

export default Order;
