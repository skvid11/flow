const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: true }
);

const postSchema = new mongoose.Schema(
  {
    author: {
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
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
    isPublic: { type: Boolean, default: true },
    // Soft delete
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Index for feed queries
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ isPublic: 1, createdAt: -1 });

const Post = mongoose.model('Post', postSchema);
module.exports = Post;
