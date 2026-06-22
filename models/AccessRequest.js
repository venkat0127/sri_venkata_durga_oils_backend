const mongoose = require('mongoose');

const accessRequestSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  employeeEmail: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined'],
    default: 'pending',
  }
}, { timestamps: true });

module.exports = mongoose.model('AccessRequest', accessRequestSchema);
