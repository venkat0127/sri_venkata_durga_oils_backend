const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  _id: { type: String },
  brandName: { type: String, default: '-' },
  itemName: { type: String, required: true },
  qty: { type: String, default: '0' },
  price: { type: String, default: '0' }
}, { _id: false });

const cartSchema = new mongoose.Schema({
  targetUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  shopName: {
    type: String,
    default: 'Unknown Shop',
  },
  date: {
    type: Date,
    default: Date.now,
  },
  items: [cartItemSchema],
}, { timestamps: true });

module.exports = mongoose.model('Cart', cartSchema);
