
const crypto = require("crypto");

// Generate a cryptographically secure 6-digit OTP
function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

// Create a secure hash bound to the customer's phone number
function hashOtp(phone, otp) {
  const secret = process.env.OTP_SECRET;

  if (!secret) {
    throw new Error("OTP_SECRET is not configured");
  }

  return crypto
    .createHmac("sha256", secret)
    .update(`${phone}:${otp}`)
    .digest("hex");
}

// Compare OTP hashes safely
function verifyOtpHash(phone, otp, storedHash) {
  if (
    typeof phone !== "string" ||
    typeof otp !== "string" ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  const expectedHash = hashOtp(phone, otp);

  const expectedBuffer = Buffer.from(expectedHash, "hex");
  const storedBuffer = Buffer.from(storedHash, "hex");

  if (expectedBuffer.length !== storedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, storedBuffer);
}

module.exports = {
  generateOtp,
  hashOtp,
  verifyOtpHash
};
