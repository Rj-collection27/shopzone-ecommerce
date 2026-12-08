
const mongoose = require("mongoose");

const otpVerificationSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
      index: true
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    purpose: {
      type: String,
      enum: ["ORDER_VERIFICATION"],
      default: "ORDER_VERIFICATION",
      required: true
    },

    codeHash: {
      type: String,
      required: true,
      select: false
    },

    expiresAt: {
      type: Date,
      required: true
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0
    },

    maxAttempts: {
      type: Number,
      default: 5
    },

    resendAvailableAt: {
      type: Date,
      required: true
    },

    verifiedAt: {
      type: Date,
      default: null
    },

    consumedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Automatically remove expired OTP records
otpVerificationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

module.exports = mongoose.model(
  "OtpVerification",
  otpVerificationSchema
);
