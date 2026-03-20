const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    text: {
      type: String,
      maxlength: 5000,
      default: '',
    },
    media: [
      {
        type: { type: String, enum: ['image', 'video', 'document'] },
        url: String,
        filename: String,
        mimetype: String,
        size: Number,
      },
    ],
    isRead: { type: Boolean, default: false },
    // Blocked by scam ban at time of sending
    blockedByScam: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

messageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });

const Message = mongoose.model('Message', messageSchema);
module.exports = Message;
