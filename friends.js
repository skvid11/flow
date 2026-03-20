const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

// GET /api/friends — My friends list
router.get('/', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('friends', 'displayName username avatar isVerified scamBan')
      .populate('friendRequests.received', 'displayName username avatar isVerified')
      .populate('friendRequests.sent', 'displayName username avatar isVerified');
    res.json({
      friends: user.friends,
      requests: {
        received: user.friendRequests.received,
        sent: user.friendRequests.sent,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/friends/request/:userId — Send friend request
router.post('/request/:userId', protect, async (req, res) => {
  try {
    const targetId = req.params.userId;
    if (targetId === req.user._id.toString())
      return res.status(400).json({ message: 'Cannot add yourself' });

    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(targetId),
    ]);
    if (!target || target.isDeleted) return res.status(404).json({ message: 'User not found' });

    if (me.friends.includes(targetId))
      return res.status(400).json({ message: 'Already friends' });

    if (me.friendRequests.sent.includes(targetId))
      return res.status(400).json({ message: 'Request already sent' });

    // If target already sent a request to me, auto-accept
    if (me.friendRequests.received.includes(targetId)) {
      me.friends.push(targetId);
      target.friends.push(req.user._id);
      me.friendRequests.received.pull(targetId);
      target.friendRequests.sent.pull(req.user._id);
      await Promise.all([me.save(), target.save()]);
      return res.json({ message: 'Friend request accepted (mutual)', status: 'friends' });
    }

    me.friendRequests.sent.push(targetId);
    target.friendRequests.received.push(req.user._id);
    await Promise.all([me.save(), target.save()]);

    await Notification.create({
      recipient: targetId,
      sender: req.user._id,
      type: 'friend_request',
    });

    res.json({ message: 'Friend request sent', status: 'sent' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/friends/accept/:userId
router.post('/accept/:userId', protect, async (req, res) => {
  try {
    const senderId = req.params.userId;
    const [me, sender] = await Promise.all([
      User.findById(req.user._id),
      User.findById(senderId),
    ]);

    if (!me.friendRequests.received.includes(senderId))
      return res.status(400).json({ message: 'No request from this user' });

    me.friends.push(senderId);
    sender.friends.push(req.user._id);
    me.friendRequests.received.pull(senderId);
    sender.friendRequests.sent.pull(req.user._id);

    await Promise.all([me.save(), sender.save()]);

    await Notification.create({
      recipient: senderId,
      sender: req.user._id,
      type: 'friend_accepted',
    });

    res.json({ message: 'Friend request accepted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/friends/request/:userId — Cancel sent request
router.delete('/request/:userId', protect, async (req, res) => {
  try {
    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(req.params.userId),
    ]);
    me.friendRequests.sent.pull(req.params.userId);
    target.friendRequests.received.pull(req.user._id);
    await Promise.all([me.save(), target.save()]);
    res.json({ message: 'Request cancelled' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/friends/:userId — Remove friend
router.delete('/:userId', protect, async (req, res) => {
  try {
    const [me, other] = await Promise.all([
      User.findById(req.user._id),
      User.findById(req.params.userId),
    ]);
    me.friends.pull(req.params.userId);
    other.friends.pull(req.user._id);
    await Promise.all([me.save(), other.save()]);
    res.json({ message: 'Friend removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
