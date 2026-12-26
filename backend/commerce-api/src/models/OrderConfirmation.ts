
import mongoose, { Schema, Document } from "mongoose";
import { randomUUID } from "crypto";

export interface IOrderConfirmation extends Document {
  confirmationId: string;
  userId: string;
  restaurantId: mongoose.Types.ObjectId;
  cartId: mongoose.Types.ObjectId;
  cartUpdatedAt: Date;
  expiresAt: Date;
  used: boolean;
}

const orderConfirmationSchema = new Schema<IOrderConfirmation>(
  {
    confirmationId: {
      type: String,
      default: () => randomUUID(),
      required: true,
      unique: true,
      index: true
    },
    userId: {
      type: String,
      required: true,
      index: true
    },
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true
    },
    cartId: {
      type: Schema.Types.ObjectId,
      ref: "Cart",
      required: true
    },
    cartUpdatedAt: {
  type: Date,
  required: true
},
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }
    },
    used: {
      type: Boolean,
      default: false,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

orderConfirmationSchema.index({ userId: 1, used: 1 });

const OrderConfirmation = mongoose.model<IOrderConfirmation>(
  "OrderConfirmation",
  orderConfirmationSchema
);

export default OrderConfirmation;

