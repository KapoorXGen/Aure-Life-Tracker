import mongoose, { Schema } from "mongoose";

const exerciseSchema = new Schema(
  {
    exerciseKey: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ["reps", "timed"], required: true },
    sets: {
      type: Number,
      min: 1,
      required: function (this: { type?: string }) {
        return this.type === "reps";
      },
    },
    reps: {
      type: Number,
      min: 1,
      required: function (this: { type?: string }) {
        return this.type === "reps";
      },
    },
    weight: { type: Number, min: 0 },
    durationSeconds: {
      type: Number,
      min: 1,
      required: function (this: { type?: string }) {
        return this.type === "timed";
      },
    },
  },
  { _id: false },
);

const versionSchema = new Schema({
  version: { type: Number, required: true, min: 1 },
  effectiveFrom: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  exercises: { type: [exerciseSchema], required: true },
  createdAt: { type: Date, default: Date.now },
});

const workoutPlanSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    startDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    endDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    durationDays: { type: Number, required: true, min: 1 },
    trainingDays: {
      type: [Number],
      required: true,
      validate: {
        validator: (days: number[]) =>
          days.length > 0 &&
          days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6),
        message: "At least one valid training day is required.",
      },
    },
    status: {
      type: String,
      enum: ["active", "completed", "replaced", "archived"],
      default: "active",
      required: true,
    },
    archivedAt: { type: Date },
    versions: { type: [versionSchema], required: true },
  },
  { timestamps: true },
);

workoutPlanSchema.index({ userId: 1, status: 1, startDate: -1 });

const WorkoutPlan =
  mongoose.models.WorkoutPlan ||
  mongoose.model("WorkoutPlan", workoutPlanSchema);

export default WorkoutPlan;
