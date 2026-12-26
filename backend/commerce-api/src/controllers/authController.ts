
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import User, { DietType } from "../models/User.js";

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return secret;
};

const generateToken = (userId: string): string => {
  return jwt.sign({ userId }, getJwtSecret(), {
    expiresIn: "24h"
  });
};

// USER SIGNUP
export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, city, diet, allergens, budget } = req.body;

    if (!name || !email || !password || !city) {
      res.status(400).json({
        success: false,
        message: "Name, email, password and city are required."
      });
      return;
    }

    if (String(password).length < 8) {
      res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
      return;
    }

    const allowedDiets: DietType[] = [
      "veg",
      "jain",
      "eggetarian",
      "nonveg"
    ];

    if (diet && !allowedDiets.includes(diet)) {
      res.status(400).json({
        success: false,
        message: "Invalid diet preference."
      });
      return;
    }

    if (allergens !== undefined && !Array.isArray(allergens)) {
      res.status(400).json({
        success: false,
        message: "Allergens must be an array."
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      city,
      diet: diet || "veg",
      allergens: allergens || [],
      budget: budget ?? 500
    });

    const token = generateToken(user._id.toString());

    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.budget
      }
    });
  } catch (error) {
    console.error("Signup error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to create account."
    });
  }
};

// USER LOGIN
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
      return;
    }

    const user = await User.findOne({
      email: String(email).trim().toLowerCase()
    }).select("+passwordHash");

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
      return;
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
      return;
    }

    const token = generateToken(user._id.toString());

    res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.budget
      }
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to log in."
    });
  }
};

// HACKATHON EVALUATION TOKEN
export const createEvalToken = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { diet, allergens, city, budget } = req.body;

    const allowedDiets: DietType[] = [
      "veg",
      "jain",
      "eggetarian",
      "nonveg"
    ];

    if (!diet || !allowedDiets.includes(diet)) {
      res.status(400).json({
        success: false,
        message: "Diet must be veg, jain, eggetarian or nonveg."
      });
      return;
    }

    if (
      !Array.isArray(allergens) ||
      typeof city !== "string" ||
      !city.trim() ||
      typeof budget !== "number" ||
      !Number.isFinite(budget) ||
      budget <= 0
    ) {
      res.status(400).json({
        success: false,
        message: "Provide allergens array, city and a positive numeric budget."
      });
      return;
    }

    const temporaryEmail = `eval-${randomUUID()}@twiggy.local`;
    const temporaryPassword = await bcrypt.hash(randomUUID(), 12);

    const user = await User.create({
      name: "Hackathon Evaluation User",
      email: temporaryEmail,
      passwordHash: temporaryPassword,
      diet,
      allergens,
      city: city.trim(),
      budget
    });

    const token = generateToken(user._id.toString());

    res.status(201).json({ token });
  } catch (error) {
    console.error("Evaluation token error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate evaluation token."
    });
  }
};

// GET USER PROFILE
export const getProfile = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user?.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required."
      });
      return;
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found."
      });
      return;
    }

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.budget,
        deliveryAddress: user.deliveryAddress
      }
    });
  } catch (error) {
    console.error("Profile error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve profile."
    });
  }
};

// UPDATE USER PROFILE
export const updateProfile = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user?.userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required."
      });
      return;
    }

    const { name, city, diet, allergens, budget, deliveryAddress } = req.body;

    const allowedDiets: DietType[] = [
      "veg",
      "jain",
      "eggetarian",
      "nonveg"
    ];

    if (diet !== undefined && !allowedDiets.includes(diet)) {
      res.status(400).json({
        success: false,
        message: "Invalid diet preference."
      });
      return;
    }

    if (allergens !== undefined && !Array.isArray(allergens)) {
      res.status(400).json({
        success: false,
        message: "Allergens must be an array."
      });
      return;
    }

    if (
      budget !== undefined &&
      (typeof budget !== "number" || !Number.isFinite(budget) || budget <= 0)
    ) {
      res.status(400).json({
        success: false,
        message: "Budget must be a positive number."
      });
      return;
    }

    const updates: Record<string, unknown> = {};

    if (name !== undefined) updates.name = name;
    if (city !== undefined) updates.city = city;
    if (diet !== undefined) updates.diet = diet;
    if (allergens !== undefined) updates.allergens = allergens;
    if (budget !== undefined) updates.budget = budget;
    if (deliveryAddress !== undefined) {
      if (
        typeof deliveryAddress !== "object" ||
        deliveryAddress === null ||
        Array.isArray(deliveryAddress)
      ) {
        res.status(400).json({
          success: false,
          message: "Delivery address must be an object."
        });
        return;
      }

      updates.deliveryAddress = deliveryAddress;
    }

    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found."
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.budget,
        deliveryAddress: user.deliveryAddress
      }
    });
  } catch (error) {
    console.error("Profile update error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update profile."
    });
  }
};
