import mongoose from "mongoose";

const GuardianRequestSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    guardian: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    relation: {
      type: String,
      default: "",
    },

    requestedBy: {
      type: String,
      enum: ["student", "guardian"],
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
      index: true,
    }
  },
  { timestamps: true }
);

export default mongoose.model("GuardianRequest", GuardianRequestSchema);