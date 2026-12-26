
import dotenv from "dotenv";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";

import connectDB from "../config/database.js";
import Restaurant from "../models/Restaurant.js";
import Menu from "../models/Menu.js";

dotenv.config();

interface RestaurantRow {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface DishRow {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "nonveg" | "egg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

async function importDataset(): Promise<void> {
  try {
    // Resolve the dataset folder from the commerce-api directory.
    const datasetFolder = path.resolve(
      process.cwd(),
      "../../database/twiggy_genie_v1"
    );

    const restaurantFile = path.join(datasetFolder, "restaurants.json");
    const dishFile = path.join(datasetFolder, "dishes.json");

    if (!fs.existsSync(restaurantFile) || !fs.existsSync(dishFile)) {
      throw new Error(
        `Dataset files not found. Expected folder: ${datasetFolder}`
      );
    }

    const restaurants: RestaurantRow[] = JSON.parse(
      fs.readFileSync(restaurantFile, "utf-8")
    );

    const dishes: DishRow[] = JSON.parse(
      fs.readFileSync(dishFile, "utf-8")
    );

    console.log("Dataset files loaded.");
    console.log(`Restaurants: ${restaurants.length}`);
    console.log(`Dishes: ${dishes.length}`);

    if (restaurants.length !== 120 || dishes.length !== 3000) {
      throw new Error("Dataset count validation failed.");
    }

    // Connect to MongoDB.
    await connectDB();

    // Import restaurants using their official dataset IDs.
    // Existing manually created restaurants are not modified.
    const restaurantOperations = restaurants.map((restaurant) => ({
      updateOne: {
        filter: { datasetId: restaurant.id },
        update: {
          $set: {
            name: restaurant.name,
            description: restaurant.description,
            cuisines: [restaurant.cuisine],
            image: "",
            address: {
              street: "",
              city: restaurant.city,
              state: "",
              pincode: ""
            },
            deliveryTime: 30,
            rating: restaurant.rating,
            totalRatings: 0,
            minimumOrder: 0,
            deliveryFee: 30,
            isOpen: restaurant.is_open,
            isActive: true,
            latitude: restaurant.lat,
            longitude: restaurant.lng,
            openHours: restaurant.open_hours,
            priceBand: restaurant.price_band
          }
        },
        upsert: true
      }
    }));

    await Restaurant.bulkWrite(restaurantOperations, {
      ordered: false
    });

    console.log("Restaurant import completed.");

    // Retrieve MongoDB IDs for the imported restaurants.
    const restaurantDocuments = await Restaurant.find({
      datasetId: { $in: restaurants.map((r) => r.id) }
    })
      .select("_id datasetId")
      .lean();

    const restaurantIdMap = new Map<string, mongoose.Types.ObjectId>();

    for (const restaurant of restaurantDocuments) {
      if (restaurant.datasetId) {
        restaurantIdMap.set(
          restaurant.datasetId,
          restaurant._id as mongoose.Types.ObjectId
        );
      }
    }

    if (restaurantIdMap.size !== restaurants.length) {
      throw new Error(
        `Restaurant mapping failed. Expected ${restaurants.length}, found ${restaurantIdMap.size}.`
      );
    }

    // Convert dataset dietary values into the existing model enum.
    const getFoodType = (
      vegType: DishRow["veg_type"]
    ): "VEG" | "NON_VEG" | "EGG" => {
      switch (vegType) {
        case "veg":
          return "VEG";
        case "nonveg":
          return "NON_VEG";
        case "egg":
          return "EGG";
        default:
          throw new Error(`Unsupported veg_type: ${vegType}`);
      }
    };

    // Import dishes, linking each dish to its MongoDB restaurant.
    const dishOperations = dishes.map((dish) => {
      const restaurantId = restaurantIdMap.get(dish.restaurant_id);

      if (!restaurantId) {
        throw new Error(
          `Restaurant not found for dish ${dish.id}: ${dish.restaurant_id}`
        );
      }

      const parentRestaurant = restaurants.find(
        (restaurant) => restaurant.id === dish.restaurant_id
      );

      return {
        updateOne: {
          filter: { datasetId: dish.id },
          update: {
            $set: {
              restaurant: restaurantId,
              name: dish.name,
              description: "",
              category: parentRestaurant?.cuisine ?? "Other",
              price: dish.price,
              image: "",
              foodType: getFoodType(dish.veg_type),
              vegType: dish.veg_type,
              jainFriendly: dish.jain_friendly,
              spiceLevel: dish.spice_level,
              allergens: Array.isArray(dish.allergens)
                ? dish.allergens
                : [],
              rating: dish.rating,
              isAvailable: true,
              isBestseller: false,
              preparationTime: dish.prep_minutes
            }
          },
          upsert: true
        }
      };
    });

    await Menu.bulkWrite(dishOperations, {
      ordered: false
    });

    // Verify the imported dataset records.
    const restaurantCount = await Restaurant.countDocuments({
      datasetId: { $in: restaurants.map((r) => r.id) }
    });

    const dishCount = await Menu.countDocuments({
      datasetId: { $in: dishes.map((d) => d.id) }
    });

    console.log("\n========== IMPORT SUMMARY ==========");
    console.log(`Restaurants imported: ${restaurantCount}/120`);
    console.log(`Dishes imported: ${dishCount}/3000`);
    console.log("====================================");

    if (restaurantCount !== 120 || dishCount !== 3000) {
      throw new Error("Final import verification failed.");
    }

    console.log("SUCCESS: Dataset import and verification completed.");
  } catch (error) {
    console.error("\nDATASET IMPORT FAILED:");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB connection closed.");
  }
}

void importDataset();
