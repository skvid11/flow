const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const Post = require('../models/Post');
const Message = require('../models/Message');
const { protect } = require('../middleware/auth');

const saveImage = async (file, subfolder) => {
  const uploadDir = path.join(__dirname, `../uploads/${subfolder}`);
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${uuidv4()}${path.extname(file.name)}`;
  await file.mv(path.join(uploadDir, filename));
  return `/uploads/${subfolder}/${filename}`;
};

// GET /api/users/:username — Public profile by username
router.get('/by-username/:username', protect, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username.toLowerCase(), isDeleted: false })
      .select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/search?q=
router.get('/search', protect, async (req, res) => {
  try {
    const { q = '' } = req.query;
    if (!q) return res.json({ users: [] });
    const users = await User.find({
      isDeleted: false,
      $or: [
        { displayName: { $regex: q, $options: 'i' } },
        { username: { $regex: q, $options: 'i' } },
      ],
    }).select('displayName username avatar isVerified scamBan').limit(20);
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /api/users/me — Update my profile
router.patch('/me', protect, async (req, res) => {
  try {
    const { displayName, username, bio } = req.body;
    const user = await User.findById(req.user._id);

    if (displayName) user.displayName = displayName.trim();
    if (bio !== undefined) user.bio = bio;

    if (username && username !== user.username) {
      const usernameRegex = /^[a-z0-9_]{3,30}$/;
      if (!usernameRegex.test(username.toLowerCase()))
        return res.status(400).json({ message: 'Invalid username format' });
      const exists = await User.findOne({ username: username.toLowerCase(), _id: { $ne: user._id } });
      if (exists) return res.status(409).json({ message: 'Username already taken' });
      user.username = username.toLowerCase();
    }

    if (req.files?.avatar) {
      const avatar = req.files.avatar;
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedTypes.includes(avatar.mimetype))
        return res.status(400).json({ message: 'Avatar must be an image' });
      user.avatar = await saveImage(avatar, 'avatars');
    }

    if (req.body.removeAvatar === 'true') user.avatar = null;

    if (req.files?.banner) {
      const banner = req.files.banner;
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(banner.mimetype))
        return res.status(400).json({ message: 'Banner must be an image' });
      user.banner = await saveImage(banner, 'banners');
    }

    if (req.body.removeBanner === 'true') user.banner = null;

    await user.save();
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PATCH /api/users/me/password
router.patch('/me/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword)
      return res.status(400).json({ message: 'Both passwords required' });
    if (newPassword.length < 8)
      return res.status(400).json({ message: 'New password must be at least 8 characters' });

    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) return res.status(401).json({ message: 'Current password is incorrect' });

    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/users/me — Delete own account
router.delete('/me', protect, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ message: 'Password required to delete account' });

    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Incorrect password' });

    user.isDeleted = true;
    user.deletedAt = new Date();
    await user.save();

    await Post.updateMany({ author: user._id }, { isDeleted: true, deletedAt: new Date() });
    await Message.updateMany({ $or: [{ sender: user._id }, { recipient: user._id }] }, { isDeleted: true });

    res.json({ message: 'Account deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/notifications
router.get('/notifications', protect, async (req, res) => {
  try {
    const Notification = require('../models/Notification');
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'displayName username avatar')
      .populate('post', 'text')
      .sort({ createdAt: -1 })
      .limit(50);

    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });

    res.json({ notifications });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
