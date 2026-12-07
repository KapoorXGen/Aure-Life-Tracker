import mongoose, { Schema } from "mongoose";

const waterLogSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    amountMl: {
      type: Number,
      required: true,
      min: 1,
    },

    // User's local calendar date: YYYY-MM-DD
    localDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    // Exact timestamp of the water entry
    loggedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

waterLogSchema.index({ userId: 1, localDate: 1, loggedAt: 1 });

const WaterLog =
  mongoose.models.WaterLog || mongoose.model("WaterLog", waterLogSchema);

export default WaterLog;