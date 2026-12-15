import mongoose, { Schema } from "mongoose";

const studiesStateSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    state: {
      type: Schema.Types.Mixed,
      required: true,
      default: () => ({ plans: [], records: [] }),
    },
  },
  { timestamps: true },
);

const StudiesState =
  mongoose.models.StudiesState ||
  mongoose.model("StudiesState", studiesStateSchema);

export default StudiesState;
