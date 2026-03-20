const User = require('../models/User');

const autoLiftBans = async () => {
  try {
    const now = new Date();
    const result = await User.updateMany(
      {
        'scamBan.isActive': true,
        'scamBan.expiresAt': { $lte: now },
      },
      {
        $set: {
          'scamBan.isActive': false,
          'scamBan.liftedAt': now,
          'scamBan.liftedReason': 'auto_expired',
        },
      }
    );
    if (result.modifiedCount > 0) {
      console.log(`✅ Auto-lifted ${result.modifiedCount} expired ban(s)`);
    }
  } catch (error) {
    console.error('❌ Ban scheduler error:', error.message);
  }
};

module.exports = { autoLiftBans };
