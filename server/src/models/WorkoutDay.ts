import mongoose, { Schema } from "mongoose";

const workoutDaySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    planId: {
      type: Schema.Types.ObjectId,
      ref: "WorkoutPlan",
      required: true,
      index: true,
    },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    isScheduled: { type: Boolean, required: true },
    status: {
      type: String,
      enum: ["scheduled", "completed", "not_completed", "rest_day"],
      required: true,
    },
    completedExerciseIds: { type: [String], default: [] },
  },
  { timestamps: true },
);

workoutDaySchema.index({ userId: 1, planId: 1, date: 1 }, { unique: true });

const WorkoutDay =
  mongoose.models.WorkoutDay || mongoose.model("WorkoutDay", workoutDaySchema);

export default WorkoutDay;
