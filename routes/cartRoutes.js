const express = require('express');
const Cart = require('../models/Cart');
const User = require('../models/User');
const { auth } = require('./authRoutes');

const router = express.Router();

// Helper to get target User Id (Owner of the group)
const getTargetUserId = async (userId) => {
  const currentUser = await User.findById(userId);
  let targetUserId = currentUser._id;
  if (currentUser.role === 'employee' && currentUser.connectedOwner) {
    targetUserId = currentUser.connectedOwner;
  }
  return targetUserId;
};

// Fetch all carts for the group
router.get('/', auth, async (req, res) => {
  try {
    const targetUserId = await getTargetUserId(req.user.id);
    const carts = await Cart.find({ targetUserId }).sort({ date: -1 }).populate('createdBy', 'name email');
    
    // Map to frontend expected format
    const formattedCarts = carts.map(cart => ({
      id: cart._id,
      shopName: cart.shopName,
      date: cart.date,
      items: cart.items,
      createdByName: cart.createdBy ? cart.createdBy.name : 'Unknown'
    }));

    res.json(formattedCarts);
  } catch (error) {
    console.error('Error fetching carts:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Save new cart
router.post('/', auth, async (req, res) => {
  try {
    const { shopName, items } = req.body;
    const targetUserId = await getTargetUserId(req.user.id);

    const newCart = new Cart({
      targetUserId,
      createdBy: req.user.id,
      shopName: shopName || 'Unknown Shop',
      items,
      date: new Date()
    });

    await newCart.save();
    res.status(201).json({ id: newCart._id });
  } catch (error) {
    console.error('Error saving cart:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update cart
router.put('/:id', auth, async (req, res) => {
  try {
    const { shopName, items } = req.body;
    const targetUserId = await getTargetUserId(req.user.id);
    
    const cart = await Cart.findById(req.params.id);
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    if (cart.targetUserId.toString() !== targetUserId.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this cart' });
    }

    cart.shopName = shopName || 'Unknown Shop';
    cart.items = items;
    cart.date = new Date(); // update the date modified

    await cart.save();
    res.json({ message: 'Cart updated successfully' });
  } catch (error) {
    console.error('Error updating cart:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete cart
router.delete('/:id', auth, async (req, res) => {
  try {
    const targetUserId = await getTargetUserId(req.user.id);
    
    const cart = await Cart.findById(req.params.id);
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    if (cart.targetUserId.toString() !== targetUserId.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this cart' });
    }

    await Cart.findByIdAndDelete(req.params.id);
    res.json({ message: 'Cart deleted successfully' });
  } catch (error) {
    console.error('Error deleting cart:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
