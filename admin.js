const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Post = require('../models/Post');
const Message = require('../models/Message');
const { protect, adminOnly } = require('../middleware/auth');

// All admin routes require auth + admin role
router.use(protect, adminOnly);

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ isDeleted: false });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const postsToday = await Post.countDocuments({ createdAt: { $gte: today }, isDeleted: false });
    const activeBans = await User.countDocuments({ 'scamBan.isActive': true, isDeleted: false });

    // Users per day (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const usersByDay = await User.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo }, isDeleted: false } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({ totalUsers, postsToday, activeBans, usersByDay });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/admin/users?search=&page=1&limit=20
router.get('/users', async (req, res) => {
  try {
    const { search = '', page = 1, limit = 20 } = req.query;
    const query = { isDeleted: false };

    if (search) {
      query.$or = [
        { displayName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await User.countDocuments(query);
    res.json({ users, total, page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/admin/users/:id — Delete user + all their posts and messages
router.delete('/users/:id', async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString())
      return res.status(400).json({ message: 'Cannot delete your own admin account' });

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Soft delete user
    user.isDeleted = true;
    user.deletedAt = new Date();
    await user.save();

    // Delete all posts
    await Post.updateMany({ author: user._id }, { isDeleted: true, deletedAt: new Date() });

    // Delete all messages
    await Message.updateMany(
      { $or: [{ sender: user._id }, { recipient: user._id }] },
      { isDeleted: true }
    );

    res.json({ message: 'User and all associated data deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/users/:id/verify — Toggle blue tick
router.post('/users/:id/verify', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });

    user.isVerified = !user.isVerified;
    await user.save();

    res.json({ isVerified: user.isVerified, message: user.isVerified ? 'Verification granted' : 'Verification removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/users/:id/scam — Apply or update scam ban
router.post('/users/:id/scam', async (req, res) => {
  try {
    const { reason, expiresAt } = req.body;
    if (!expiresAt) return res.status(400).json({ message: 'expiresAt (ban end date) is required' });

    const banEndDate = new Date(expiresAt);
    if (isNaN(banEndDate.getTime()) || banEndDate <= new Date())
      return res.status(400).json({ message: 'expiresAt must be a future date' });

    const user = await User.findById(req.params.id);
    if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });
    if (user.isAdmin) return res.status(400).json({ message: 'Cannot ban an admin account' });

    user.scamBan = {
      isActive: true,
      reason: reason || '',
      startedAt: new Date(),
      expiresAt: banEndDate,
      liftedAt: null,
      liftedReason: null,
    };
    await user.save();

    res.json({ message: 'Scam ban applied', scamBan: user.scamBan });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/admin/users/:id/scam — Lift ban early
router.delete('/users/:id/scam', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });

    user.scamBan.isActive = false;
    user.scamBan.liftedAt = new Date();
    user.scamBan.liftedReason = 'manual';
    await user.save();

    res.json({ message: 'Ban lifted early' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
