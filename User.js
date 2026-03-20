const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9_]{3,30}$/,
    },
    avatar: {
      type: String,
      default: null, // path to uploaded file or null
    },
    banner: {
      type: String,
      default: null,
    },
    bio: {
      type: String,
      maxlength: 300,
      default: '',
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false, // Blue tick — only admin can grant
    },
    scamBan: {
      isActive: { type: Boolean, default: false },
      reason: { type: String, default: '' },
      startedAt: { type: Date, default: null },
      expiresAt: { type: Date, default: null },
      liftedAt: { type: Date, default: null },
      liftedReason: { type: String, default: null }, // 'manual' | 'auto_expired'
    },
    friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    friendRequests: {
      sent: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      received: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Never expose sensitive fields
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

const User = mongoose.model('User', userSchema);
module.exports = User;
