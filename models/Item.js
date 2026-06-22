const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  brandName: {
    type: String,
    default: '',
  },
  itemName: {
    type: String,
    required: true,
  },
  qty: {
    type: String,
    default: '',
  },
  price: {
    type: String,
    default: '',
  },
  imageUrl: {
    type: String,
    default: '',
  }
}, { timestamps: true });

module.exports = mongoose.model('Item', itemSchema);
