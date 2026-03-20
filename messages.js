const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const Message = require('../models/Message');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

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

// GET /api/messages/conversations — List all conversations
router.get('/conversations', protect, async (req, res) => {
  try {
    const userId = req.user._id;

    // Get unique conversation partners
    const messages = await Message.aggregate([
      {
        $match: {
          $or: [{ sender: userId }, { recipient: userId }],
          isDeleted: false,
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [
              { $lt: ['$sender', '$recipient'] },
              { a: '$sender', b: '$recipient' },
              { a: '$recipient', b: '$sender' },
            ],
          },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$recipient', userId] }, { $eq: ['$isRead', false] }] },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { 'lastMessage.createdAt': -1 } },
    ]);

    // Populate partner info
    const populated = await Promise.all(
      messages.map(async (conv) => {
        const partnerId = conv._id.a.equals(userId) ? conv._id.b : conv._id.a;
        const partner = await User.findById(partnerId).select(
          'displayName username avatar isVerified scamBan'
        );
        return { partner, lastMessage: conv.lastMessage, unreadCount: conv.unreadCount };
      })
    );

    res.json({ conversations: populated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/messages/:userId — Get conversation with user
router.get('/:userId', protect, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const myId = req.user._id;
    const otherId = req.params.userId;

    const messages = await Message.find({
      $or: [
        { sender: myId, recipient: otherId },
        { sender: otherId, recipient: myId },
      ],
      isDeleted: false,
    })
      .populate('sender', 'displayName username avatar')
      .populate('recipient', 'displayName username avatar')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    // Mark as read
    await Message.updateMany(
      { sender: otherId, recipient: myId, isRead: false },
      { isRead: true }
    );

    res.json({ messages: messages.reverse() });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/messages/:userId — Send message
router.post('/:userId', protect, async (req, res) => {
  try {
    const { text } = req.body;
    const sender = await User.findById(req.user._id);
    const recipient = await User.findById(req.params.userId);

    if (!recipient || recipient.isDeleted)
      return res.status(404).json({ message: 'Recipient not found' });

    // Check scam ban on sender
    const isScamBanned = sender.scamBan?.isActive;

    const media = [];
    if (req.files) {
      const files = Array.isArray(req.files.media) ? req.files.media : [req.files.media].filter(Boolean);
      for (const file of files) {
        const type = getMediaType(file.mimetype);
        const saved = await saveFile(file, `messages/${type}s`);
        media.push({ type, ...saved });
      }
    }

    if (!text && media.length === 0)
      return res.status(400).json({ message: 'Message must have text or media' });

    const message = await Message.create({
      sender: req.user._id,
      recipient: req.params.userId,
      text: text || '',
      media,
      blockedByScam: isScamBanned,
    });

    const populated = await Message.findById(message._id)
      .populate('sender', 'displayName username avatar')
      .populate('recipient', 'displayName username avatar');

    // Emit via Socket.IO if not scam-banned
    if (!isScamBanned) {
      const io = req.app.get('io');
      io.emit(`message:${req.params.userId}`, populated);
    }

    res.status(201).json({ message: populated, blockedByScam: isScamBanned });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
