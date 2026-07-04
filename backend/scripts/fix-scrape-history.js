
const mongoose = require('mongoose');
const ScrapeHistory = require('../src/models/ScrapeHistory');
require('dotenv').config({ path: '.env' });

function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

const fixScrapeHistory = async () => {
  try {
    console.log('🔍 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/client-automation');
    console.log('✅ Connected to MongoDB');

    // Get ALL ScrapeHistory
    const allScrapeHistories = await ScrapeHistory.find({}).sort({ createdAt: 1 }); // Oldest first!
    console.log('📜 Found total ScrapeHistory:', allScrapeHistories.length);

    // Group by user + keyword + normalized country
    const groups = {};
    allScrapeHistories.forEach(sh => {
      const normalizedCountry = normalizeCountry(sh.country);
      const groupKey = `${sh.user.toString()}---${sh.keyword}---${normalizedCountry}`;
      
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
        groups[groupKey].push(sh);
    });

    console.log('📦 Found', Object.keys(groups).length, 'unique (user, keyword, country) groups');

    // Fix each group:
    let totalFixed = 0;
    for (const groupKey of Object.keys(groups)) {
      const group = groups[groupKey];
      console.log('\n🔧 Fixing group:', groupKey);
      console.log('   Entries:', group.map(sh => ({
        _id: sh._id.toString(),
        createdAt: sh.createdAt,
        currentBatchNumber: sh.batchNumber
      })));

      // Re-assign batch numbers IN ORDER OF CREATION!
      for (let i = 0; i < group.length; i++) {
        const sh = group[i];
        const newBatchNumber = i + 1; // Batch number is just sequential!
        if (sh.batchNumber !== newBatchNumber) {
          console.log(`   📝 Updating ${sh._id.toString()}: batchNumber ${sh.batchNumber} → ${newBatchNumber}`);
          await ScrapeHistory.findByIdAndUpdate(sh._id, { batchNumber: newBatchNumber });
          totalFixed++;
        }
      }
    }

    console.log('\n✅ Fixed', totalFixed, 'ScrapeHistory entries!');
    console.log('🎉 Done!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
};

fixScrapeHistory();
