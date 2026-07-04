
const mongoose = require('mongoose');
const ScrapeHistory = require('../src/models/ScrapeHistory');
require('dotenv').config({ path: '.env' });

function normalizeCountry(country) {
  if (!country) return 'Unknown';
  let normalized = country.trim().toLowerCase();
  normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());
  return normalized || 'Unknown';
}

const debugBatchNumber = async () => {
  try {
    // 🔴 EDIT THESE VALUES TO MATCH YOUR TEST CASE!
    const TEST_USER_ID = 'YOUR_TEST_USER_ID'; // Replace this!
    const TEST_KEYWORD = 'book store'; // Replace this!
    const TEST_COUNTRY = 'Dubai'; // Replace this!

    console.log('🔍 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/client-automation');
    console.log('✅ Connected to MongoDB');

    const normalizedCountry = normalizeCountry(TEST_COUNTRY);
    console.log('🔎 Testing with params:');
    console.log('   user:', TEST_USER_ID);
    console.log('   keyword:', TEST_KEYWORD);
    console.log('   country (original):', TEST_COUNTRY);
    console.log('   country (normalized):', normalizedCountry);

    // 1. Get ALL ScrapeHistory entries for this user
    console.log('\n📜 ALL ScrapeHistory entries for this user:');
    const allSH = await ScrapeHistory.find({ user: TEST_USER_ID });
    console.log(allSH.map(sh => ({
      _id: sh._id.toString(),
      keyword: sh.keyword,
      country: sh.country,
      normalizedCountry: normalizeCountry(sh.country),
      batchNumber: sh.batchNumber
    })));

    // 2. Find entries matching our criteria
    console.log('\n🔍 Filtered ScrapeHistory entries (matching keyword and normalized country):');
    const matchingSH = allSH.filter(sh => 
      sh.keyword === TEST_KEYWORD &&
      normalizeCountry(sh.country) === normalizedCountry
    );
    console.log(matchingSH.map(sh => ({
      _id: sh._id.toString(),
      keyword: sh.keyword,
      country: sh.country,
      batchNumber: sh.batchNumber
    })));

    // 3. Try the query that scraperController uses!
    console.log('\n🧪 Testing scraperController findOne query:');
    const lastBatchFromFindOne = await ScrapeHistory.findOne({
      user: TEST_USER_ID,
      keyword: TEST_KEYWORD,
      country: normalizedCountry
    }).sort({ batchNumber: -1 });
    console.log('   findOne result:', lastBatchFromFindOne ? {
      _id: lastBatchFromFindOne._id.toString(),
      batchNumber: lastBatchFromFindOne.batchNumber
    } : null);

    // 4. Try a different approach: sort ALL and take last
    console.log('\n🧪 Testing alternative approach:');
    const allMatchingSorted = await ScrapeHistory.find({
      user: TEST_USER_ID,
      keyword: TEST_KEYWORD,
      country: normalizedCountry
    }).sort({ batchNumber: -1 }).limit(5);
    console.log('   Sorted (descending) results:', allMatchingSorted.map(sh => ({
      _id: sh._id.toString(),
      batchNumber: sh.batchNumber
    })));

    // 5. Check batch numbers
    if (allMatchingSorted.length > 0) {
      const maxBatch = allMatchingSorted[0].batchNumber;
      console.log('   Highest batch number found:', maxBatch);
      console.log('   Next batch should be:', maxBatch + 1);
    } else {
      console.log('   No matching batches found — next batch should be 1');
    }

    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
};

debugBatchNumber();
