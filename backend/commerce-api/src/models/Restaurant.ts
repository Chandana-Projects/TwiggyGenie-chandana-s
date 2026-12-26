
import mongoose, { Schema, Document } from "mongoose";

export interface IRestaurant extends Document {
  datasetId?: string;
  name: string;
  description: string;
  cuisines: string[];
  image: string;
  address: {
    street?: string;
    city: string;
    state?: string;
    pincode?: string;
  };
  deliveryTime: number;
  rating: number;
  totalRatings: number;
  minimumOrder: number;
  deliveryFee: number;
  isOpen: boolean;
  isActive: boolean;
  latitude?: number;
  longitude?: number;
  openHours?: string;
  priceBand?: number;
}

const RestaurantSchema = new Schema<IRestaurant>(
  {
    datasetId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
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
      maxlength: 1000
    },

    cuisines: {
      type: [String],
      required: true,
      default: []
    },

    image: {
      type: String,
      default: ""
    },

    address: {
      street: { type: String, default: "" },
      city: { type: String, required: true, index: true },
      state: { type: String, default: "" },
      pincode: { type: String, default: "" }
    },

    deliveryTime: {
      type: Number,
      default: 30,
      min: 5,
      max: 180
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    totalRatings: {
      type: Number,
      default: 0,
      min: 0
    },

    minimumOrder: {
      type: Number,
      default: 0,
      min: 0
    },

    deliveryFee: {
      type: Number,
      default: 30,
      min: 0
    },

    isOpen: {
      type: Boolean,
      default: true
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true
    },

    latitude: {
      type: Number
    },

    longitude: {
      type: Number
    },

    openHours: {
      type: String,
      default: ""
    },

    priceBand: {
  type: Number,
  min: 1,
  max: 4
}
  },
  {
    timestamps: true,
    versionKey: false
  }
);

RestaurantSchema.index({
  name: "text",
  description: "text",
  cuisines: "text"
});

RestaurantSchema.index({ isActive: 1, isOpen: 1 });


const Restaurant = mongoose.model<IRestaurant>(
  "Restaurant",
  RestaurantSchema
);

export default Restaurant;
