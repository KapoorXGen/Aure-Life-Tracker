import mongoose, { Schema } from "mongoose";

const nutritionEntrySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    localDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    mealType: {
      type: String,
      enum: ["Breakfast", "Lunch", "Snack", "Dinner"],
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.1,
      max: 10000,
    },
    quantityUnit: {
      type: String,
      enum: ["g", "ml"],
      required: true,
    },
    calories: {
      type: Number,
      required: true,
      min: 0,
      max: 10000,
    },
    proteinG: {
      type: Number,
      required: true,
      min: 0,
      max: 1000,
    },
    carbsG: {
      type: Number,
      required: true,
      min: 0,
      max: 1000,
    },
    fatG: {
      type: Number,
      required: true,
      min: 0,
      max: 1000,
    },
  },
  { timestamps: true },
);

nutritionEntrySchema.index({ userId: 1, localDate: 1, createdAt: 1 });

const NutritionEntry =
  mongoose.models.NutritionEntry ||
  mongoose.model("NutritionEntry", nutritionEntrySchema);

export default NutritionEntry;
