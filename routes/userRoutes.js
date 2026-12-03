
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");

const {
  JWT_SECRET,
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

const router = express.Router();

// Customer-only protection
function customerOnly(req, res, next) {
  if (!req.user || req.user.role !== "user") {
    return res.status(403).json({
      message: "Customer access only"
    });
  }

  next();
}

// Safe customer response
function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    role: user.role,
    addresses: user.addresses || []
  };
}

// Register User
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: "Name, email and password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(400).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "user"
    });

    res.status(201).json({
      message: "User registered successfully",
      user: safeUser(user)
    });
  } catch (error) {
    res.status(500).json({
      message: "Registration failed"
    });
  }
});

// Login User
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase()
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: safeUser(user)
    });
  } catch (error) {
    res.status(500).json({
      message: "Login failed"
    });
  }
});

// Get logged-in customer profile
router.get("/me", protect, customerOnly, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    res.json({
      user: safeUser(user)
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch profile"
    });
  }
});

// Update customer profile
router.put("/me", protect, customerOnly, async (req, res) => {
  try {
    const { name, email } = req.body;

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({
        message: "Name and email are required"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: req.user.id }
    });

    if (existing) {
      return res.status(400).json({
        message: "Email is already in use"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    user.name = name.trim();
    user.email = normalizedEmail;

    await user.save();

    res.json({
      message: "Profile updated successfully",
      user: safeUser(user)
    });
  } catch (error) {
    res.status(500).json({
      message: "Profile update failed"
    });
  }
});

// Update customer mobile number
router.put("/me/phone", protect, customerOnly, async (req, res) => {
  try {
    const { phone } = req.body;

    if (
      typeof phone !== "string" ||
      !/^[0-9]{10}$/.test(phone.trim())
    ) {
      return res.status(400).json({
        message: "Enter a valid 10-digit mobile number"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    user.phone = phone.trim();

    await user.save();

    res.json({
      message: "Mobile number saved successfully",
      user: safeUser(user)
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to save mobile number"
    });
  }
});

// Change password
router.put("/change-password", protect, customerOnly, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: "Both passwords are required"
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "New password must be at least 8 characters"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    const valid = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!valid) {
      return res.status(400).json({
        message: "Current password is incorrect"
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);

    await user.save();

    res.json({
      message: "Password changed successfully. Please log in again."
    });
  } catch (error) {
    res.status(500).json({
      message: "Password change failed"
    });
  }
});

// Get saved addresses
router.get("/addresses", protect, customerOnly, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("addresses");

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    res.json({
      addresses: user.addresses || []
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch addresses"
    });
  }
});

// Add address
router.post("/addresses", protect, customerOnly, async (req, res) => {
  try {
    const {
      label,
      fullName,
      phone,
      pincode,
      house,
      area,
      landmark,
      city,
      state,
      isDefault
    } = req.body;

    const required = [
      fullName,
      phone,
      pincode,
      house,
      area,
      city,
      state
    ];

    if (required.some(value => !value?.trim())) {
      return res.status(400).json({
        message: "Please fill all required address fields"
      });
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      return res.status(400).json({
        message: "Enter a valid 10-digit phone number"
      });
    }

    if (!/^[0-9]{6}$/.test(pincode.trim())) {
      return res.status(400).json({
        message: "Enter a valid 6-digit pincode"
      });
    }

    if (label && !["Home", "Office", "Other"].includes(label)) {
      return res.status(400).json({
        message: "Invalid address label"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    if (user.addresses.length >= 20) {
      return res.status(400).json({
        message: "Maximum 20 addresses allowed"
      });
    }

    const makeDefault =
      user.addresses.length === 0 || isDefault === true;

    if (makeDefault) {
      user.addresses.forEach(address => {
        address.isDefault = false;
      });
    }

    user.addresses.push({
      label: label || "Home",
      fullName: fullName.trim(),
      phone: phone.trim(),
      pincode: pincode.trim(),
      house: house.trim(),
      area: area.trim(),
      landmark: landmark?.trim() || "",
      city: city.trim(),
      state: state.trim(),
      isDefault: makeDefault
    });

    await user.save();

    res.status(201).json({
      message: "Address added successfully",
      addresses: user.addresses
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to add address"
    });
  }
});

// Update address
router.put("/addresses/:id", protect, customerOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid address ID"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    const address = user.addresses.id(req.params.id);

    if (!address) {
      return res.status(404).json({
        message: "Address not found"
      });
    }

    const fields = [
      "label",
      "fullName",
      "phone",
      "pincode",
      "house",
      "area",
      "landmark",
      "city",
      "state"
    ];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        address[field] =
          typeof req.body[field] === "string"
            ? req.body[field].trim()
            : req.body[field];
      }
    }

    if (
      !address.fullName ||
      !address.phone ||
      !address.pincode ||
      !address.house ||
      !address.area ||
      !address.city ||
      !address.state
    ) {
      return res.status(400).json({
        message: "Please fill all required address fields"
      });
    }

    if (!/^[0-9]{10}$/.test(address.phone)) {
      return res.status(400).json({
        message: "Enter a valid 10-digit phone number"
      });
    }

    if (!/^[0-9]{6}$/.test(address.pincode)) {
      return res.status(400).json({
        message: "Enter a valid 6-digit pincode"
      });
    }

    if (!["Home", "Office", "Other"].includes(address.label)) {
      return res.status(400).json({
        message: "Invalid address label"
      });
    }

    if (req.body.isDefault === true) {
      user.addresses.forEach(item => {
        item.isDefault = item._id.equals(address._id);
      });
    }

    await user.save();

    res.json({
      message: "Address updated successfully",
      addresses: user.addresses
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to update address"
    });
  }
});

// Set default address
router.put("/addresses/:id/default", protect, customerOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid address ID"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    const address = user.addresses.id(req.params.id);

    if (!address) {
      return res.status(404).json({
        message: "Address not found"
      });
    }

    user.addresses.forEach(item => {
      item.isDefault = item._id.equals(address._id);
    });

    await user.save();

    res.json({
      message: "Default address updated",
      addresses: user.addresses
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to set default address"
    });
  }
});

// Delete address
router.delete("/addresses/:id", protect, customerOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid address ID"
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    const address = user.addresses.id(req.params.id);

    if (!address) {
      return res.status(404).json({
        message: "Address not found"
      });
    }

    const wasDefault = address.isDefault;

    user.addresses.pull({
      _id: req.params.id
    });

    if (wasDefault && user.addresses.length > 0) {
      user.addresses[0].isDefault = true;
    }

    await user.save();

    res.json({
      message: "Address deleted successfully",
      addresses: user.addresses
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to delete address"
    });
  }
});

// Admin: Get all users
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching users"
    });
  }
});

// Admin: Delete user
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid user ID"
      });
    }

    const deletedUser = await User.findByIdAndDelete(req.params.id);

    if (!deletedUser) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      message: "User deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      message: "Error deleting user"
    });
  }
});

module.exports = router;
