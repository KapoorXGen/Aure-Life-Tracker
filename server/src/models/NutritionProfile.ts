import mongoose, { Schema } from "mongoose";

const nutritionGoalValuesSchema = new Schema(
  {
    calories: { type: Number, min: 1, max: 15000, required: true },
    proteinG: { type: Number, min: 0, max: 1000, required: true },
    carbsG: { type: Number, min: 0, max: 1000, required: true },
    fatG: { type: Number, min: 0, max: 1000, required: true },
  },
  { _id: false },
);

const datedNutritionGoalsSchema = new Schema(
  {
    effectiveFrom: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    goals: { type: nutritionGoalValuesSchema, required: true },
  },
  { _id: false },
);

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
    goalHistory: {
      type: [datedNutritionGoalsSchema],
      default: [],
    },
  },
  { timestamps: true },
);

const NutritionProfile =
  mongoose.models.NutritionProfile ||
  mongoose.model("NutritionProfile", nutritionProfileSchema);

export default NutritionProfile;
