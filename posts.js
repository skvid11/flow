const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const Post = require('../models/Post');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

// Helper: save uploaded file
const saveFile = async (file, subfolder) => {
  const uploadDir = path.join(__dirname, `../uploads/${subfolder}`);
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${uuidv4()}${path.extname(file.name)}`;
  await file.mv(path.join(uploadDir, filename));
  return { url: `/uploads/${subfolder}/${filename}`, filename: file.name, mimetype: file.mimetype, size: file.size };
};

const getMediaType = (mimetype) => {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  return 'document';
};

// GET /api/posts/feed — Friend posts + public posts
router.get('/feed', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const user = await User.findById(req.user._id).select('friends');
    const friendIds = user.friends;

    const posts = await Post.find({
      isDeleted: false,
      $or: [
        { author: { $in: friendIds } },
        { author: req.user._id },
        { isPublic: true },
      ],
      // Exclude scam-banned users from public feed
    })
      .populate({
        path: 'author',
        select: 'displayName username avatar isVerified scamBan',
      })
      .populate({ path: 'comments.author', select: 'displayName username avatar' })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    // Filter out scam-banned authors from public feed (shadow ban)
    const filtered = posts.filter((post) => {
      if (post.author._id.equals(req.user._id)) return true; // own posts always visible
      if (post.author.scamBan?.isActive) return false; // hide shadow-banned
      return true;
    });

    res.json({ posts: filtered, page: parseInt(page) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts — Create post
router.post('/', protect, async (req, res) => {
  try {
    const { text, isPublic } = req.body;
    const media = [];

    if (req.files) {
      const files = Array.isArray(req.files.media) ? req.files.media : [req.files.media].filter(Boolean);
      for (const file of files) {
        const type = getMediaType(file.mimetype);
        const saved = await saveFile(file, `posts/${type}s`);
        media.push({ type, ...saved });
      }
    }

    if (!text && media.length === 0)
      return res.status(400).json({ message: 'Post must have text or media' });

    const post = await Post.create({
      author: req.user._id,
      text: text || '',
      media,
      isPublic: isPublic !== 'false',
    });

    const populated = await Post.findById(post._id)
      .populate('author', 'displayName username avatar isVerified scamBan');

    res.status(201).json({ post: populated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts/:id/like
router.post('/:id/like', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post || post.isDeleted) return res.status(404).json({ message: 'Post not found' });

    const userId = req.user._id;
    const liked = post.likes.includes(userId);

    if (liked) {
      post.likes.pull(userId);
    } else {
      post.likes.push(userId);
      // Notify post author
      if (!post.author.equals(userId)) {
        await Notification.create({
          recipient: post.author,
          sender: userId,
          type: 'like',
          post: post._id,
        });
      }
    }

    await post.save();
    res.json({ likes: post.likes.length, liked: !liked });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts/:id/comment
router.post('/:id/comment', protect, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ message: 'Comment text required' });

    const post = await Post.findById(req.params.id);
    if (!post || post.isDeleted) return res.status(404).json({ message: 'Post not found' });

    post.comments.push({ author: req.user._id, text });
    await post.save();

    if (!post.author.equals(req.user._id)) {
      await Notification.create({
        recipient: post.author,
        sender: req.user._id,
        type: 'comment',
        post: post._id,
      });
    }

    const updated = await Post.findById(post._id)
      .populate('author', 'displayName username avatar isVerified')
      .populate('comments.author', 'displayName username avatar');

    res.json({ post: updated });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/posts/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    if (!post.author.equals(req.user._id) && !req.user.isAdmin)
      return res.status(403).json({ message: 'Not authorized' });

    post.isDeleted = true;
    post.deletedAt = new Date();
    await post.save();

    res.json({ message: 'Post deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/posts/user/:userId
router.get('/user/:userId', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const targetUser = await User.findById(req.params.userId);
    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    const posts = await Post.find({ author: req.params.userId, isDeleted: false })
      .populate('author', 'displayName username avatar isVerified scamBan')
      .populate('comments.author', 'displayName username avatar')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    res.json({ posts });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
