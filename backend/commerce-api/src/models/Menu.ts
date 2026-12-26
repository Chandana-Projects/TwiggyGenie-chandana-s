
import mongoose, { Schema, Document } from "mongoose";

export interface IMenu extends Document {
  datasetId?: string;
  restaurant: mongoose.Types.ObjectId;
  name: string;
  description: string;
  category: string;
  price: number;
  image: string;
  foodType: "VEG" | "NON_VEG" | "EGG" | "VEGAN";
  vegType?: "veg" | "nonveg" | "egg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  rating: number;
  isAvailable: boolean;
  isBestseller: boolean;
  preparationTime: number;
}

const MenuSchema = new Schema<IMenu>(
  {
    datasetId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },

    restaurant: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },

    category: {
      type: String,
      required: true,
      trim: true,
      index: true
    },

    price: {
      type: Number,
      required: true,
      min: 1
    },

    image: {
      type: String,
      default: ""
    },

    foodType: {
      type: String,
      enum: ["VEG", "NON_VEG", "EGG", "VEGAN"],
      required: true
    },

    vegType: {
      type: String,
      enum: ["veg", "nonveg", "egg"]
    },

    jainFriendly: {
      type: Boolean,
      default: false
    },

    spiceLevel: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    allergens: {
      type: [String],
      default: []
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    isAvailable: {
      type: Boolean,
      default: true
    },

    isBestseller: {
      type: Boolean,
      default: false
    },

    preparationTime: {
      type: Number,
      required: true,
      min: 1,
      max: 180
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

MenuSchema.index({ restaurant: 1, isAvailable: 1 });
MenuSchema.index({ restaurant: 1, category: 1 });

MenuSchema.index({ vegType: 1, jainFriendly: 1 });

const Menu = mongoose.model<IMenu>("Menu", MenuSchema);

export default Menu;
