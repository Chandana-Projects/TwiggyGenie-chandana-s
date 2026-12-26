
import mongoose, { Document, Schema } from "mongoose";

export type DietType = "veg" | "jain" | "eggetarian" | "nonveg";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  diet: DietType;
  allergens: string[];
  city: string;
  budget: number;
  deliveryAddress: {
    fullName?: string;
    phone?: string;
    street?: string;
    area?: string;
    city?: string;
    state?: string;
    pincode?: string;
    landmark?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      trim: true,
      default: "Twiggy Genie User"
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    diet: {
      type: String,
      enum: ["veg", "jain", "eggetarian", "nonveg"],
      default: "veg"
    },
    allergens: {
      type: [String],
      default: []
    },
    city: {
      type: String,
      required: true,
      trim: true
    },
    budget: {
      type: Number,
      default: 500,
      min: 1
    },
    deliveryAddress: {
      fullName: String,
      phone: String,
      street: String,
      area: String,
      city: String,
      state: String,
      pincode: String,
      landmark: String
    }
  },
  {
    timestamps: true
  }
);

const User = mongoose.model<IUser>("User", UserSchema);

export default User;
