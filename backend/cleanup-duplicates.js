// Script to remove duplicate leads from database
require('dotenv').config();
const mongoose = require('mongoose');
const Lead = require('./src/models/Lead');

async function cleanupDuplicates() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Get all users
    const allLeads = await Lead.find({}).sort({ createdAt: 1 });
    console.log(`📊 Total leads found: ${allLeads.length}`);

    // Group by user + name
    const seen = new Map();
    const toDelete = [];

    for (const lead of allLeads) {
      const key = `${lead.user}_${lead.name}`;
      
      if (seen.has(key)) {
        // Duplicate found - mark for deletion (keep oldest)
        toDelete.push(lead._id);
        console.log(`🔍 Duplicate found: ${lead.name} (${lead._id})`);
      } else {
        seen.set(key, lead._id);
      }
    }

    if (toDelete.length === 0) {
      console.log('✅ No duplicates found!');
    } else {
      console.log(`\n⚠️  Found ${toDelete.length} duplicate leads`);
      console.log('🗑️  Deleting duplicates...');
      
      const result = await Lead.deleteMany({ _id: { $in: toDelete } });
      console.log(`✅ Deleted ${result.deletedCount} duplicate leads`);
    }

    const finalCount = await Lead.countDocuments();
    console.log(`\n📊 Final lead count: ${finalCount}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('👋 Database connection closed');
  }
}

cleanupDuplicates();
