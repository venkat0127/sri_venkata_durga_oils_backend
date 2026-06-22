const express = require('express');
const Notification = require('../models/Notification');
const { auth } = require('./authRoutes');

const router = express.Router();

// Get notifications for the owner
router.get('/', auth, async (req, res) => {
  try {
    const notifications = await Notification.find({ ownerId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50); // limit to recent 50 notifications
      
    res.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Optional: mark notifications as read
router.post('/mark-read', auth, async (req, res) => {
  try {
    await Notification.updateMany(
      { ownerId: req.user.id, read: false },
      { $set: { read: true } }
    );
    res.json({ message: 'Notifications marked as read' });
  } catch (error) {
    console.error('Error marking notifications as read:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
