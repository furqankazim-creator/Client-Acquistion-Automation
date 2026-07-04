const mongoose = require('mongoose');
require('dotenv').config();

async function cleanup() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    const Lead = mongoose.model('Lead', new mongoose.Schema({}, { strict: false }));
    const indexes = await Lead.collection.indexes();
    console.log('📋 Current indexes:', indexes.map(i => i.name));

    // Drop the old user_1_name_1 index
    try {
      await Lead.collection.dropIndex('user_1_name_1');
      console.log('✅ Dropped index user_1_name_1');
    } catch (err) {
      if (err.code === 27) {
        console.log('ℹ️  Index user_1_name_1 doesn\'t exist');
      } else {
        throw err;
      }
    }

    console.log('✅ Cleanup complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

cleanup();
