const { validationResult } = require("express-validator");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const generateToken = require("../utils/generateToken");

const sendValidationErrors = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      message: errors.array().map((e) => e.msg).join(", "),
    });
    return true;
  }
  return false;
};

const userResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  organization: user.organization,
});

const register = asyncHandler(async (req, res) => {
  if (sendValidationErrors(req, res)) return;

  const { name, email, password, role, organization } = req.body;

  const safeRole = ["engineer", "employer", "contractor"].includes(role)
    ? role
    : "engineer";

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    res.status(409);
    throw new Error("Email is already registered");
  }

  const user = await User.create({ name, email, password, role: safeRole, organization });

  res.status(201).json({
    success: true,
    token: generateToken(user),
    user: userResponse(user),
  });
});

const login = asyncHandler(async (req, res) => {
  if (sendValidationErrors(req, res)) return;

  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error("Invalid email or password");
  }

  res.json({
    success: true,
    token: generateToken(user),
    user: userResponse(user),
  });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: userResponse(req.user) });
});

// PATCH /api/auth/me  { name, organization, fcmToken, currentPassword, newPassword }
const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+password");

  if (req.body.name !== undefined) {
    if (!String(req.body.name).trim()) {
      res.status(400);
      throw new Error("Name cannot be empty");
    }
    user.name = String(req.body.name).trim();
  }
  if (req.body.organization !== undefined) user.organization = req.body.organization;
  if (req.body.fcmToken !== undefined) user.fcmToken = req.body.fcmToken || null;

  if (req.body.newPassword) {
    if (!req.body.currentPassword || !(await user.matchPassword(req.body.currentPassword))) {
      res.status(400);
      throw new Error("Current password is incorrect");
    }
    if (String(req.body.newPassword).length < 6) {
      res.status(400);
      throw new Error("New password must be at least 6 characters");
    }
    user.password = req.body.newPassword;
  }

  await user.save();
  res.json({ success: true, user: userResponse(user) });
});

module.exports = { register, login, me, updateMe };
