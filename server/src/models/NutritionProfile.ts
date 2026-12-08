import mongoose, { Schema } from "mongoose";

const nutritionProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    currentWeightKg: {
      type: Number,
      min: 20,
      max: 350,
      default: null,
    },
    goalsMode: {
      type: String,
      enum: ["suggested", "custom"],
      default: "suggested",
    },
    caloriesGoal: {
      type: Number,
      min: 1,
      max: 15000,
    },
    proteinGoalG: {
      type: Number,
      min: 0,
      max: 1000,
    },
    carbsGoalG: {
      type: Number,
      min: 0,
      max: 1000,
    },
    fatGoalG: {
      type: Number,
      min: 0,
      max: 1000,
    },
  },
  { timestamps: true },
);

const NutritionProfile =
  mongoose.models.NutritionProfile ||
  mongoose.model("NutritionProfile", nutritionProfileSchema);

export default NutritionProfile;
