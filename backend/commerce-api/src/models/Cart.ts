
import mongoose, { Document, Schema, Types } from "mongoose";

export interface ICartItem {
  menuItem: Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  image: string;
  foodType: "VEG" | "NON_VEG" | "EGG" | "VEGAN";
}

export interface ICart extends Document {
  userId: string;
  restaurant: Types.ObjectId;
  items: ICartItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

const cartItemSchema = new Schema<ICartItem>(
  {
    menuItem: {
      type: Schema.Types.ObjectId,
      ref: "Menu",
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },
    image: {
      type: String,
      default: ""
    },
    foodType: {
      type: String,
      enum: ["VEG", "NON_VEG", "EGG", "VEGAN"],
      required: true
    }
  },
  { _id: false }
);

const cartSchema = new Schema<ICart>(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    restaurant: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true
    },
    items: {
      type: [cartItemSchema],
      default: []
    },
    subtotal: {
      type: Number,
      default: 0,
      min: 0
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAmount: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

cartSchema.index({ userId: 1, restaurant: 1 }, { unique: true });

const Cart = mongoose.model<ICart>("Cart", cartSchema);

export default Cart;
