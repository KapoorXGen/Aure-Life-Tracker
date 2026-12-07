import mongoose, { Schema } from "mongoose";

const waterGoalSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    targetMl: {
      type: Number,
      required: true,
      min: 1,
    },

    // Date from which this goal becomes effective
    effectiveFrom: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
  },
  {
    timestamps: true,
  },
);

// One goal record per user per effective date
waterGoalSchema.index({ userId: 1, effectiveFrom: 1 }, { unique: true });

const WaterGoal =
  mongoose.models.WaterGoal || mongoose.model("WaterGoal", waterGoalSchema);

export default WaterGoal;