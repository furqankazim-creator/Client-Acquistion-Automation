const Notification = require('../models/Notification');

// @desc    Get recent notifications + unread count
// @route   GET /api/notifications
// @access  Private
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const notifications = await Notification.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(30);
    const unreadCount = await Notification.countDocuments({ user: userId, read: false });

    res.status(200).json({
      status: 'success',
      data: { notifications, unreadCount }
    });
  } catch (err) {
    console.error('Get notifications error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to load notifications' });
  }
};

// @desc    Mark all notifications as read
// @route   POST /api/notifications/mark-all-read
// @access  Private
exports.markAllRead = async (req, res) => {
  try {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.status(200).json({ status: 'success' });
  } catch (err) {
    console.error('Mark notifications read error:', err);
    res.status(500).json({ status: 'error', message: 'Failed to mark notifications as read' });
  }
};
