const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");

// GET /api/notifications?limit=30&unread=true
const listNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const filter = { user: req.user._id };
  if (req.query.unread === "true") filter.read = false;

  const [items, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("project", "name")
      .populate("claim", "title status"),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);

  res.json({ success: true, unreadCount, data: items });
});

// PATCH /api/notifications/:id/read
const markRead = asyncHandler(async (req, res) => {
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { read: true },
    { new: true }
  );
  if (!item) {
    res.status(404);
    throw new Error("Notification not found");
  }
  res.json({ success: true, data: item });
});

// PATCH /api/notifications/read-all
const markAllRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ success: true, updated: r.modifiedCount });
});

// DELETE /api/notifications/:id
const deleteNotification = asyncHandler(async (req, res) => {
  const r = await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!r.deletedCount) {
    res.status(404);
    throw new Error("Notification not found");
  }
  res.json({ success: true });
});

module.exports = { listNotifications, markRead, markAllRead, deleteNotification };
