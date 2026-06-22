const express = require('express');
const multer = require('multer');
const path = require('path');
const Item = require('../models/Item');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { auth } = require('./authRoutes');

const router = express.Router();

// Multer storage for item pictures
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, 'item_' + Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Get all items (with optional search)
router.get('/', auth, async (req, res) => {
  try {
    const { search } = req.query;
    const currentUser = await User.findById(req.user.id);
    let targetUserId = currentUser._id;
    
    // If employee and connected to an owner, fetch owner's items
    if (currentUser.role === 'employee' && currentUser.connectedOwner) {
      targetUserId = currentUser.connectedOwner;
    }

    let query = { user: targetUserId };

    if (search) {
      query.$or = [
        { brandName: { $regex: search, $options: 'i' } },
        { itemName: { $regex: search, $options: 'i' } }
      ];
    }

    const items = await Item.find(query).sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Add new item
router.post('/', auth, upload.single('image'), async (req, res) => {
  try {
    const { brandName, itemName, qty, price } = req.body;
    let imageUrl = '';

    if (req.file) {
      imageUrl = '/uploads/' + req.file.filename;
    }

    const currentUser = await User.findById(req.user.id);
    let targetUserId = currentUser._id;
    
    // If employee and connected to an owner, add to owner's inventory
    if (currentUser.role === 'employee' && currentUser.connectedOwner) {
      targetUserId = currentUser.connectedOwner;
    }

    const newItem = new Item({
      user: targetUserId,
      brandName,
      itemName,
      qty,
      price,
      imageUrl
    });

    await newItem.save();
    res.status(201).json(newItem);
  } catch (error) {
    console.error('Error adding item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Clear all quantities
router.put('/clear-qty', auth, async (req, res) => {
  try {
    const currentUser = await User.findById(req.user.id);
    let targetUserId = currentUser._id;
    
    // If employee and connected to an owner, clear owner's inventory
    if (currentUser.role === 'employee' && currentUser.connectedOwner) {
      targetUserId = currentUser.connectedOwner;
    }

    await Item.updateMany(
      { user: targetUserId },
      { $set: { qty: '0', price: '0' } }
    );

    res.json({ message: 'All items cleared successfully' });
  } catch (error) {
    console.error('Error clearing quantities:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update item
router.put('/:id', auth, upload.single('image'), async (req, res) => {
  try {
    const { brandName, itemName, qty, price } = req.body;
    
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });

    const currentUser = await User.findById(req.user.id);
    let targetUserId = currentUser._id;
    if (currentUser.role === 'employee' && currentUser.connectedOwner) {
      targetUserId = currentUser.connectedOwner;
    }

    // Verify ownership
    if (item.user.toString() !== targetUserId.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this item' });
    }

    // Track changes for notification if user is an employee
    let changes = [];
    if (price && item.price !== price) changes.push(`price to ${price}`);
    if (qty && item.qty !== qty) changes.push(`quantity to ${qty}`);
    if (itemName && item.itemName !== itemName) changes.push(`item name to ${itemName}`);
    if (brandName && item.brandName !== brandName) changes.push(`brand name to ${brandName}`);

    // Create Notification
    if (currentUser.role === 'employee' && currentUser.connectedOwner && changes.length > 0) {
      const message = `${currentUser.name} changed ${item.itemName} (${item.brandName}):\n- ${changes.join('\n- ')}`;
      const notification = new Notification({
        ownerId: currentUser.connectedOwner,
        message: message,
      });
      await notification.save();
    }

    item.brandName = brandName || item.brandName;
    item.itemName = itemName || item.itemName;
    item.qty = qty || item.qty;
    item.price = price || item.price;

    if (req.file) {
      item.imageUrl = '/uploads/' + req.file.filename;
    }

    await item.save();
    res.json(item);

  } catch (error) {
    console.error('Error updating item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete item
router.delete('/:id', auth, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });

    const currentUser = await User.findById(req.user.id);
    let targetUserId = currentUser._id;
    if (currentUser.role === 'employee' && currentUser.connectedOwner) {
      targetUserId = currentUser.connectedOwner;
    }

    // Verify ownership
    if (item.user.toString() !== targetUserId.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this item' });
    }

    // Optional: Notification for deletion could be added here if desired

    await Item.findByIdAndDelete(req.params.id);
    res.json({ message: 'Item removed successfully' });

  } catch (error) {
    console.error('Error deleting item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
