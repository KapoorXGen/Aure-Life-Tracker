import mongoose, { Schema } from "mongoose";

const taskSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    priority: {
      type: Number,
      required: true,
      min: 1,
    },

    repeat: {
      type: String,
      enum: ["Once", "Daily", "Custom"],
      default: "Once",
    },

    dueDate: {
      type: String,
      default: "",
    },

    completed: {
      type: Boolean,
      default: false,
    },

    completedDate: {
      type: String,
      default: "",
    },

    completedDates: {
      type: [String],
      default: [],
      validate: {
        validator: (dates: string[]) =>
          dates.every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)),
        message: "Completion dates must use YYYY-MM-DD format.",
      },
    },

    time: {
      type: String,
      default: "—",
    },

    // Manual tasks are controlled by Todo.
    // Module tasks will be controlled by their source module.
    sourceType: {
      type: String,
      enum: ["manual", "water", "workout", "nutrition"],
      default: "manual",
      required: true,
    },

    // Identifier of the originating module record, when applicable.
    sourceId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

taskSchema.index({ userId: 1, sourceType: 1, sourceId: 1 });
taskSchema.index(
  { userId: 1, sourceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      sourceType: "water",
      sourceId: "daily-water-intake",
    },
    name: "unique_daily_water_task_per_user",
  },
);
taskSchema.index(
  { userId: 1, sourceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      sourceType: "workout",
      sourceId: { $type: "string" },
    },
    name: "unique_workout_task_per_day",
  },
);

const Task = mongoose.models.Task || mongoose.model("Task", taskSchema);

export default Task;